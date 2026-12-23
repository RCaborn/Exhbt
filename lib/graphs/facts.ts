import { many } from "./reader";
import type { Fact, FactKind } from "./recipe";
import type { Work } from "./derive";
import { has, numeric, sayCol, type Col, type Table } from "./table";
import { figures, fitLine, plainNumber, quantile, rankLink, round, sensibleDp, stats, unitFactor, withUnit, dayText, type Stats } from "./num";
import { isAim, type Said, type Sentence } from "./text";

/** Every number code works out, each tied to its columns and its slice, and to the stated number it agrees with. */
export type Cond = { col: string; op: "=" | "!=" | "<" | "<=" | ">" | ">="; value: string };
export type F = Fact & {
  conds: Cond[];
  unit?: string;
  n: number;
  /** For a comparison: the two facts it is of, and the group column that tells them apart. */
  parts?: [F, F];
  over?: string;
  /** The difference is no bigger than the scatter would give by luck about one time in twenty. */
  unclear?: boolean;
  /** Stated numbers it agrees with, and how sure that is, 0 to 1. */
  meets: { s: Said; q: number }[];
  /** How large it is for its spread, 0 to 1: for ranking when nothing is stated. */
  pull: number;
  /** For a count past an aim: the stated aim. */
  aim?: Said;
  words: string;
};
export const whereOf = (c: Cond[]) => c.map((x) => `${x.col} ${x.op} ${x.value}`).join(" and ");

const MAX = 4000;
export function factsOf(w: Work, said: Said[]): F[] {
  const out: F[] = [];
  for (const t of w.tables) out.push(...tableFacts(t, w, said).slice(0, MAX));
  // Tables printed in the write-up only repeat what the write-up says; the files behind it count for more.
  match(out, said, w);
  return out;
}

function tableFacts(t: Table, w: Work, said: Said[]): F[] {
  const out: F[] = [],
    keep = (i: number) => t.keep[i] === 1,
    all: number[] = [];
  for (let i = 0; i < t.n; i++) if (keep(i)) all.push(i);
  const add = (
    kind: FactKind,
    cols: string[],
    conds: Cond[],
    value: number,
    dp: number,
    unit: string | undefined,
    n: number,
    words: string,
    more: Partial<F> = {},
  ): F => {
    const v = round(value, dp);
    const f: F = {
      id: "",
      kind,
      table: t.id,
      cols: [...new Set(cols)],
      ...(conds.length ? { where: whereOf(conds) } : {}),
      conds,
      value: v === 0 ? 0 : v,
      text: withUnit(plainNumber(value, dp), unit),
      from: "all",
      n,
      unit,
      meets: [],
      pull: 0,
      words,
      ...more,
    };
    out.push(f);
    exactly.set(f, value);
    return f;
  };
  const say = (c: Cond[]) =>
    c.length
      ? `, ${c.map((x) => (x.op === "=" ? (/^[\d.]+%?$|^(yes|no)$/i.test(x.value) ? `${sayCol(t, x.col)} ${x.value}` : x.value) : x.op === "!=" ? `without ${sayCol(t, x.col)} ${x.value}` : `${sayCol(t, x.col)} ${x.op} ${x.value}`)).join(", ")}`
      : "";
  add("rows", [], [], all.length, 0, undefined, all.length, `${many(t.rowName)} in the table`);

  const measures = t.cols.filter((c) => c.type === "number" && c.num),
    groups = t.cols.filter((c) => c.type === "group" && c.levels!.length >= 2);
  const slices: { conds: Cond[]; idx: number[]; gs: Col[]; ks: number[] }[] = [{ conds: [], idx: all, gs: [], ks: [] }];
  const eq = (g: Col, k: number): Cond => ({ col: g.name, op: "=", value: g.levels![k]! });
  const split = (idx: number[], g: Col) => {
    const s: number[][] = g.levels!.map(() => []);
    for (const i of idx) {
      const k = g.lv![i]!;
      if (k >= 0) s[k]!.push(i);
    }
    return s;
  };
  for (const g of groups) split(all, g).forEach((idx, k) => idx.length && slices.push({ conds: [eq(g, k)], idx, gs: [g], ks: [k] }));
  for (const g of groups)
    for (const h of groups) {
      if (
        g === h ||
        (h.tests && g.tests) ||
        (g.spans && h.spans && g.spans.on === h.spans.on) ||
        g.levels!.length * h.levels!.length > 24 ||
        all.length / (g.levels!.length * h.levels!.length) < 2 ||
        groups.indexOf(g) > groups.indexOf(h)
      )
        continue;
      split(all, g).forEach((a, k) => split(a, h).forEach((idx, j) => idx.length && slices.push({ conds: [eq(g, k), eq(h, j)], idx, gs: [g, h], ks: [k, j] })));
    }

  /* One measure, over each slice. */
  type Cellular = { s: Stats; mean: F; median?: F; p95?: F };
  const book = new Map<string, Cellular>(),
    at = (m: Col, c: Cond[]) => `${m.name}|${whereOf(c)}`;
  for (const m of measures)
    for (const sl of slices) {
      const v = sl.idx.filter((i) => has(m, i)).map((i) => m.num![i]!);
      if (v.length < 2) continue;
      const s = stats(v)!,
        own = t.made && m.made ? Math.max(0, m.dp - 1) : m.dp,
        dp = (x: number) => sensibleDp(x, own),
        nm = sayCol(t, m.name),
        one = v.length === s.n && t.n <= 12 && v.length < 3;
      const mean = add(
        "mean",
        [m.name, ...sl.gs.map((g) => g.name)],
        sl.conds,
        s.mean,
        t.made && m.made ? own : m.dp ? Math.max(m.dp, dp(s.mean)) : dp(s.mean),
        m.unit,
        s.n,
        `mean ${nm}${say(sl.conds)}`,
      );
      const c: Cellular = { s, mean };
      if (s.n >= 3 && !one) {
        c.median = add("median", mean.cols, sl.conds, s.median, dpOf(s.median, own), m.unit, s.n, `median ${nm}${say(sl.conds)}`);
        add("min", mean.cols, sl.conds, s.min, m.dp, m.unit, s.n, `smallest ${nm}${say(sl.conds)}`);
        add("max", mean.cols, sl.conds, s.max, m.dp, m.unit, s.n, `largest ${nm}${say(sl.conds)}`);
      }
      if (s.n >= 50) c.p95 = add("p95", mean.cols, sl.conds, s.p95, dpOf(s.p95, m.dp), m.unit, s.n, `95th percentile of ${nm}${say(sl.conds)}`);
      book.set(at(m, sl.conds), c);
      // A made difference: how many went one way.
      const pair = (w.pairs.get(t.id) ?? []).find((p) => p.diff === m.name);
      if (pair || (/ change$/.test(m.name) && m.made)) {
        const up = v.filter((x) => x > 0).length,
          down = v.filter((x) => x < 0).length;
        for (const [k, op, side] of [
          [up, ">", "above"],
          [down, "<", "below"],
        ] as const)
          add(
            "count",
            mean.cols,
            [...sl.conds, { col: m.name, op, value: "0" }],
            k,
            0,
            undefined,
            v.length,
            pair
              ? `${many(t.rowName)} with ${sayCol(t, pair.a)} ${side} ${sayCol(t, pair.b)}${say(sl.conds)}`
              : `${many(t.rowName)} where it went ${op === ">" ? "up" : "down"}${say(sl.conds)}`,
            { of: v.length },
          );
      }
      // How many reach the aim the write-up works to.
      if (m.unit && !m.made && sl.conds.length)
        for (const a of said.filter((q) => isAim(q) && unitFactor(q.unit, m.unit) === 1 && q.value > s.min * 0.2 && q.value < s.max * 3).slice(0, 2))
          add(
            "count",
            mean.cols,
            [...sl.conds, { col: m.name, op: ">=", value: String(a.value) }],
            v.filter((x) => x >= a.value).length,
            0,
            undefined,
            v.length,
            `${many(t.rowName)} at or over ${a.text}${say(sl.conds)}`,
            { of: v.length, aim: a },
          );
    }

  /* One level against another: the first against each, and each against the one before. */
  const compare = (
    g: Col,
    get: (k: number) => F | undefined,
    outer: Cond[],
    kinds: ("diff" | "percent" | "ratio")[],
    sd?: (k: number) => Stats | undefined,
  ) => {
    const n = g.levels!.length,
      two = n === 2;
    for (let j = 1; j < n; j++)
      for (const i of new Set([0, j - 1])) {
        const a = get(i),
          b = get(j);
        if (!a || !b) continue;
        const conds = two ? outer : [...outer, eq(g, j)],
          cols = [...new Set([...a.cols, ...b.cols])],
          what = `${b.words} against ${a.words.split(", ").slice(1).join(", ") || a.words}`,
          sa = sd?.(i),
          sb = sd?.(j);
        const se = sa && sb && sa.n > 1 && sb.n > 1 ? Math.sqrt(sa.sd ** 2 / sa.n + sb.sd ** 2 / sb.n) : undefined,
          d = b.value - a.value,
          dps = Math.max(...[a, b].map((q) => q.text.split(".")[1]?.match(/^\d+/)?.[0].length ?? 0));
        const shared: Partial<F> = {
          parts: [a, b],
          over: g.name,
          ...(se !== undefined ? { unclear: Math.abs(d) < 2 * se } : {}),
          pull: se ? Math.min(1, Math.abs(d) / se / 12) : sa && sb ? 0.2 : 0,
        };
        const av = exact.get(a) ?? a.value,
          bv = exact.get(b) ?? b.value;
        if (kinds.includes("diff")) add("diff", cols, conds, bv - av, dps, a.unit === "%" ? "points" : a.unit, a.n + b.n, `difference: ${what}`, shared);
        if (kinds.includes("percent") && av > 0 && bv > 0 && a.unit !== "%" && a.unit !== "points")
          add("percent", cols, conds, (100 * (bv - av)) / av, 1, "%", a.n + b.n, `percentage change: ${what}`, shared);
        if (kinds.includes("ratio") && av > 0 && bv > 0 && Math.max(av / bv, bv / av) >= 1.5)
          add("ratio", cols, conds, Math.max(av / bv, bv / av), 1, undefined, a.n + b.n, `times ${bv > av ? "larger" : "smaller"}: ${what}`, shared);
      }
  };
  const exact = new Map<F, number>();
  for (const c of book.values()) {
    exact.set(c.mean, c.s.mean);
    if (c.median) exact.set(c.median, c.s.median);
    if (c.p95) exact.set(c.p95, c.s.p95);
  }
  for (const m of measures)
    for (const g of groups)
      for (const outer of [{ conds: [] as Cond[] }, ...slices.filter((s) => s.conds.length === 1 && s.gs[0] !== g && !(s.gs[0]!.spans && g.spans))]) {
        const key = (k: number) => {
          const c = [...outer.conds, eq(g, k)],
            d = [eq(g, k), ...outer.conds];
          return book.get(at(m, c)) ?? book.get(at(m, d));
        };
        if (!g.levels!.some((_, k) => key(k))) continue;
        compare(
          g,
          (k) => key(k)?.mean,
          outer.conds,
          ["diff", "percent"],
          (k) => key(k)?.s,
        );
        if ((key(0)?.s.n ?? 0) >= 3) compare(g, (k) => key(k)?.median, outer.conds, ["diff", "percent"]);
        compare(g, (k) => key(k)?.p95, outer.conds, ["percent", "ratio"]);
      }

  /* Counts and shares. */
  for (const g of groups)
    if (!g.spans)
      for (const sl of slices) {
        if (
          sl.gs.includes(g) ||
          sl.conds.length > 1 ||
          sl.gs.some((q) => q.tests && g.tests) ||
          (!!g.tests && g.tests.on === sl.gs[0]?.name) ||
          sl.gs[0]?.tests?.on === g.name
        )
          continue;
        const idx = sl.idx.filter((i) => g.lv![i]! >= 0),
          s = split(idx, g);
        if (!idx.length) continue;
        g.levels!.forEach((l, k) => {
          if (g.made && l === "no") return;
          const conds = [...sl.conds, eq(g, k)],
            cols = [g.name, ...sl.gs.map((q) => q.name)];
          add("count", cols, conds, s[k]!.length, 0, undefined, idx.length, `${many(t.rowName)}: ${sayCol(t, g.name)} ${l}${say(sl.conds)}`, {
            of: idx.length,
          });
          if (idx.length >= 10)
            add("share", cols, conds, (100 * s[k]!.length) / idx.length, 0, "%", idx.length, `share: ${sayCol(t, g.name)} ${l}${say(sl.conds)}`, {
              of: idx.length,
            });
        });
      }
  for (const p of w.parts.get(t.id) ?? []) {
    const a = t.cols.find((c) => c.name === p.part)!,
      b = t.cols.find((c) => c.name === p.whole)!,
      pooled = new Map<string, F>(),
      order = t.cols.filter((c) => c.type === "order" || c.type === "date").slice(0, 1);
    const pool = (idx: number[], conds: Cond[], cols: string[]) => {
      let x = 0,
        y = 0,
        n = 0;
      for (const i of idx)
        if (has(a, i) && has(b, i)) {
          x += a.num![i]!;
          y += b.num![i]!;
          n++;
        }
      if (!y) return;
      const f =
        y >= 10
          ? add("share", [a.name, b.name, ...cols], conds, (100 * x) / y, 1, "%", n, `share: ${sayCol(t, a.name)} of ${sayCol(t, b.name)}${say(conds)}`, {
              of: y,
            })
          : add("count", [a.name, b.name, ...cols], conds, x, 0, undefined, n, `${sayCol(t, a.name)} of ${sayCol(t, b.name)}${say(conds)}`, { of: y });
      if (y >= 10) {
        exact.set(f, (100 * x) / y);
        add("count", f.cols, conds, x, 0, undefined, n, `${sayCol(t, a.name)}${say(conds)}`, { of: y });
      }
      pooled.set(whereOf(conds), f);
    };
    for (const sl of slices)
      if (!sl.gs.some((g) => g.tests))
        pool(
          sl.idx,
          sl.conds,
          sl.gs.map((g) => g.name),
        );
    // Tables of a few named rows: each row is its own share.
    if (t.n <= 12) {
      const l = t.cols.find((c) => c.type === "label" || c.type === "group");
      if (l?.type === "label") all.forEach((i) => pool([i], [{ col: l.name, op: "=", value: l.raw[i]! }], [l.name]));
    }
    for (const o of order) {
      const vs = [...new Set(all.filter((i) => has(o, i)).map((i) => o.num![i]!))];
      if (vs.length >= 6 && vs.length <= 120)
        for (const v of vs)
          pool(
            all.filter((i) => o.num![i] === v),
            [{ col: o.name, op: "=", value: o.type === "date" ? new Date(v * 864e5).toISOString().slice(0, 10) : String(v) }],
            [o.name],
          );
    }
    for (const g of groups)
      for (const outer of [{ conds: [] as Cond[] }, ...slices.filter((s) => s.conds.length === 1 && s.gs[0] !== g)])
        compare(g, (k) => pooled.get(whereOf([...outer.conds, eq(g, k)])) ?? pooled.get(whereOf([eq(g, k), ...outer.conds])), outer.conds, ["diff"]);
  }

  /* Two measures against each other. */
  const nums = t.cols.filter((c) => numeric(c) && c.num && c.gaps < t.n * 0.4);
  if (nums.length <= 14)
    for (const x of nums)
      for (const y of nums) {
        if (
          x === y ||
          y.type === "group" ||
          (y.made && (y.made.includes(`"${x.name}"`) || x.made)) ||
          x.made?.includes(`"${y.name}"`) ||
          (x.made && !/ (before|after|change)$/.test(x.name))
        )
          continue;
        for (const sl of slices.filter(
          (s) => s.conds.length <= 1 && !s.gs.includes(x) && s.gs.every((g) => g.levels!.length <= 4 && !g.tests && g.spans?.on !== x.name),
        )) {
          const idx = sl.idx.filter((i) => has(x, i) && has(y, i));
          if (idx.length < 8 || idx.length > 50_000) continue;
          lineFacts(idx, x, y, sl.conds, [y.name, x.name, ...sl.gs.map((g) => g.name)]);
          if (!sl.conds.length && idx.length <= 60) apart(idx, x, y);
        }
        steps(x, y);
      }
  function lineFacts(idx: number[], x: Col, y: Col, conds: Cond[], cols: string[]) {
    const X = idx.map((i) => x.num![i]!),
      Y = idx.map((i) => y.num![i]!),
      l = fitLine(X, Y);
    if (!l) return;
    const rho = idx.length <= 20_000 ? rankLink(X, Y) : l.r,
      nx = sayCol(t, x.name),
      ny = sayCol(t, y.name),
      pull = Math.abs(rho) * Math.min(1, idx.length / 20) * 0.7,
      unclear = Math.abs(rho) < 2 / Math.sqrt(idx.length);
    const pear = said.some((s) => /\br\s*=|pearson/i.test(s.where[0]!.text) && Math.abs(s.value - l.r) <= 0.5 * 10 ** -s.dp + 1e-9 && s.figs >= 2);
    add("link", cols, conds, pear ? l.r : rho, 2, undefined, idx.length, `${pear ? "correlation" : "rank correlation"} of ${ny} with ${nx}${say(conds)}`, {
      pull,
      unclear,
    });
    if (idx.length < 10) return;
    const span = Math.max(...some(X)) - Math.min(...some(X)),
      nice = 10 ** Math.floor(Math.log10(span / 4));
    const steps = [...new Set([1, 10, 100, 1000, nice])].filter((s) => s <= span * 0.7),
      hit = steps.find((s) =>
        said.some(
          (q) =>
            q.figs >= 2 &&
            Math.abs(Math.abs(l.slope * s) - Math.abs(q.value)) <= 0.5 * 10 ** -q.dp + 1e-9 &&
            q.where.some((w2) => /gradient|slope|\bper\b|every|each|extra|line/.test(w2.low)),
        ),
      );
    const step = hit ?? (steps.includes(1) && Math.abs(l.slope) >= 0.1 ? 1 : nice),
      v = l.slope * step,
      stated = said.find((q) => q.figs >= 3 && Math.abs(Math.abs(v) - Math.abs(q.value)) <= 0.5 * 10 ** -q.dp + 1e-9);
    const f = add(
      "slope",
      cols,
      conds,
      v,
      stated ? stated.dp : Math.max(sensibleDp(v, y.dp + 1), Math.min(y.dp, 2)),
      y.unit,
      idx.length,
      `${ny} for each ${step === 1 ? "" : `${step} `}${x.unit ?? "step"}${x.unit ? ` of ${nx}` : ` in ${nx}`}${say(conds)}`,
      { step, pull, unclear },
    );
    if (stated?.pm) f.pm = stated.pm;
    add("fit", cols, conds, l.r ** 2, 2, undefined, idx.length, `R squared of ${ny} on ${nx}${say(conds)}`, { pull: pull * 0.6 });
  }
  /** One row that sits far off the line the others make. It is named, shown and left out of the line. */
  function apart(idx: number[], x: Col, y: Col) {
    let worst: { i: number; z: number } | null = null;
    for (const i of idx) {
      const o = idx.filter((k) => k !== i),
        l = fitLine(
          o.map((k) => x.num![k]!),
          o.map((k) => y.num![k]!),
        );
      if (!l || Math.abs(l.r) < 0.6) continue;
      const res = o.map((k) => y.num![k]! - l.start - l.slope * x.num![k]!),
        sd = Math.sqrt(res.reduce((a, r) => a + r * r, 0) / Math.max(1, o.length - 2)),
        z = Math.abs(y.num![i]! - l.start - l.slope * x.num![i]!) / (sd || 1);
      if (z > 3.2 && (!worst || z > worst.z)) worst = { i, z };
    }
    if (!worst) return;
    const v = x.num![worst.i]!,
      on = idx.filter((k) => x.num![k] === v).length === 1 ? x : idx.filter((k) => y.num![k] === y.num![worst!.i]).length === 1 ? y : null;
    if (!on) return;
    const val = String(on.num![worst.i]!),
      label = t.cols.find((c) => c.type === "label")?.raw[worst.i];
    lineFacts(
      idx.filter((k) => k !== worst!.i),
      x,
      y,
      [{ col: on.name, op: "!=", value: val }],
      [y.name, x.name],
    );
    add(
      "min",
      [y.name, x.name],
      [{ col: on.name, op: "=", value: val }],
      y.num![worst.i]!,
      y.dp,
      y.unit,
      1,
      `${sayCol(t, y.name)} at ${label ?? `${sayCol(t, on.name)} ${val}`}, the row far from the line`,
      { pull: 0.5 },
    );
  }
  /** Readings taken several at a time along a line: the mean at each stop and the biggest step between neighbours. */
  function steps(x: Col, y: Col) {
    if (y.made || t.n > 20_000) return;
    const vs = new Map<number, number[]>();
    for (const i of all) if (has(x, i) && has(y, i)) (vs.get(x.num![i]!) ?? vs.set(x.num![i]!, []).get(x.num![i]!)!).push(y.num![i]!);
    const k = [...vs.keys()].sort((a, b) => a - b);
    if (k.length < 5 || k.length > 60 || [...vs.values()].filter((v) => v.length >= 3).length < k.length * 0.8) return;
    const ms = k.map((v) => stats(vs.get(v)!)!),
      fs = k.map((v, i) =>
        add(
          "mean",
          [y.name, x.name],
          [{ col: x.name, op: "=", value: String(v) }],
          ms[i]!.mean,
          Math.max(y.dp, sensibleDp(ms[i]!.mean, y.dp)),
          y.unit,
          ms[i]!.n,
          `mean ${sayCol(t, y.name)} at ${v}${x.unit ? ` ${x.unit}` : ""}`,
        ),
      );
    const way = Math.sign(ms[ms.length - 1]!.mean - ms[0]!.mean);
    let best = 1;
    for (let i = 1; i < k.length; i++) if (Math.abs(ms[i]!.mean - ms[i - 1]!.mean) > Math.abs(ms[best]!.mean - ms[best - 1]!.mean)) best = i;
    const d = ms[best]!.mean - ms[best - 1]!.mean,
      others = ms
        .slice(1)
        .map((m, i) => Math.abs(m.mean - ms[i]!.mean))
        .filter((_, i) => i !== best - 1)
        .sort((a, b) => a - b);
    if (Math.abs(d) > 1.5 * quantile(others, 0.5))
      add(
        "change",
        [y.name, x.name],
        [
          { col: x.name, op: ">=", value: String(k[best - 1]) },
          { col: x.name, op: "<=", value: String(k[best]) },
        ],
        d,
        Math.max(1, y.dp),
        y.unit,
        ms[best]!.n + ms[best - 1]!.n,
        `biggest step in mean ${sayCol(t, y.name)}, from ${k[best - 1]} to ${k[best]}${x.unit ? ` ${x.unit}` : ""}`,
        { parts: [fs[best - 1]!, fs[best]!], pull: Math.sign(d) !== way ? 0.8 : 0.4 },
      );
  }

  /* Rows with a date and no measurement: where they bunch. */
  const date = t.cols.find((c) => c.type === "date");
  if (date && t.made && !measures.some((m) => m.name !== "Times cited")) {
    const d = all.map((i) => date.num![i]!).sort((a, b) => a - b),
      n = d.length,
      span = d[n - 1]! - d[0]!;
    let best = { a: 0, b: 0, k: -1 };
    if (span > 0)
      for (let a = 0; a < n; a++)
        for (let b = a + 2; b < n; b++) {
          if (b - a + 1 > n * 0.8) break;
          if (a > 0 && d[a - 1] === d[a]) break;
          if (d[b + 1] === d[b]) continue;
          const k = (b - a + 1) / n - (d[b]! - d[a]!) / span;
          if (k > best.k) best = { a, b, k };
        }
    if (best.k > 0.15) {
      const y = date.grain === "year",
        txt = (v: number) => new Date(v * 864e5).toISOString().slice(0, 10);
      add(
        "count",
        [date.name],
        [
          { col: date.name, op: ">=", value: txt(d[best.a]!) },
          { col: date.name, op: "<=", value: txt(d[best.b]!) },
        ],
        best.b - best.a + 1,
        0,
        undefined,
        n,
        `${many(t.rowName)} from ${dayText(d[best.a]!, y ? "year" : "day")} to ${dayText(d[best.b]!, y ? "year" : "day")}, where they bunch`,
        { of: n, pull: Math.min(1, best.k * 1.6) },
      );
    }
  }
  // The five percent far out, where a few are very far.
  for (const m of measures) {
    const c = book.get(at(m, []));
    if (!c || c.s.n < 100 || c.s.median <= 0 || c.s.p95 / c.s.median < 5) continue;
    const cut = round(c.s.p95, m.dp);
    add(
      "tail",
      [m.name],
      [{ col: m.name, op: ">", value: String(cut) }],
      all.filter((i) => m.num![i]! > cut).length,
      0,
      undefined,
      c.s.n,
      `${many(t.rowName)} over ${withUnit(plainNumber(cut, m.dp), m.unit)}, the slowest or largest one in twenty`,
      { of: c.s.n, pull: 0.5 },
    );
  }
  return out;
}
const dpOf = (v: number, own: number) => (Number.isInteger(round(v, own)) && own === 0 ? (round(v, 1) !== Math.round(v) ? 1 : 0) : own);
function* some(v: number[]) {
  for (const x of v) yield x;
}

/* ---------------- facts against the write-up ---------------- */

const KIND: Partial<Record<FactKind, RegExp>> = {
  mean: /\b(mean|means|average|averages|averaged)\b/,
  median: /\b(median|medians|typical|p50)\b/,
  p95: /\b(p95|95th percentile)\b/,
  link: /\br\s*=|correlat|spearman|\brank\b/,
  slope: /\b(gradient|slope|per|every|each|extra|line)\b/,
  fit: /\br²|r squared|r2\b/,
  percent: /\b(rise|rose|up|down|fell|fall|drop|dropped|higher|lower|below|above|increase|more|less|change)\b/,
  ratio: /\b(times|half|twice|x\b)|\dx\b/,
  diff: /\b(difference|points|slower|faster|higher|lower|more|less|up|down|behind|above|below|over|jump|jumps|gap|change)\b/,
  change: /\b(jump|jumps|step|then|other side|drop)\b/,
  min: /\b(lowest|smallest|least|narrowest|slowest|from|only|weakest)\b/,
  max: /\b(highest|largest|biggest|most|widest|best|longest|to|up to)\b/,
  count: /\bof\b|\bout of\b|\bnone\b/,
  share: /%|per cent|share|went from|compliance/,
};
const RIVAL: Partial<Record<FactKind, RegExp>> = {
  mean: /\b(median|p95|percentile|p50)\b/,
  median: /\b(mean|average|averaged|p95|percentile)\b/,
  p95: /\b(median|mean|average|p50|p90)\b/,
};
const STOP = new Set(["with", "from", "before", "after", "without", "this", "that", "stage", "side", "minus", "change", "each", "rate", "number", "total"]);
const stems = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9%£°]+/)
    .filter((q) => q.length > 2 && !STOP.has(q))
    .map((q) => (/^\d/.test(q) ? q : q.slice(0, 5)));

function match(fs: F[], said: Said[], w: Work) {
  const byId = new Map(w.tables.map((t) => [t.id, t])),
    nameStems = new Map<string, string[]>(),
    stemsOf = (s: string) => {
      let q = nameStems.get(s);
      if (!q) nameStems.set(s, (q = stems(s)));
      return q;
    };
  const doc = new Set(w.tables.filter((t) => t.from.kind === "doc-table" && !t.made && t.n < 10).map((t) => t.id));
  for (const s of said) {
    if (s.role === "error" || (s.role === "test" && s.figs < 3)) continue;
    const figs = s.figs,
      base = s.of ? 0.9 : figs <= 0 ? 0 : figs === 1 ? 0.1 : figs === 2 ? (s.value < 0 || s.pm !== undefined ? 0.65 : 0.4) : figs === 3 ? 0.8 : 1,
      tol = 0.5 * 10 ** -s.dp + 1e-9;
    if (!base) continue;
    const texts = s.where.slice(0, 6).map((q) => `${q.low} `);
    for (const f of fs) {
      if (f.kind === "rows" || (doc.has(f.table) && !(f.kind === "count" || f.kind === "share"))) continue;
      const signed =
        f.kind === "diff" ||
        f.kind === "percent" ||
        f.kind === "slope" ||
        f.kind === "link" ||
        f.kind === "change" ||
        (!!f.unit && f.value < 0) ||
        / minus | change$/.test(f.cols[0] ?? "");
      let k = 1;
      if (f.kind === "count" || f.kind === "tail") {
        if (s.unit || f.value !== s.value || (s.of !== undefined && s.of !== f.of)) continue;
      } else if (s.of) continue;
      else if (f.unit && s.unit && f.unit !== s.unit) {
        if ((f.unit === "points" && s.unit === "%") || (f.unit === "%" && s.unit === "points" && f.kind !== "percent")) k = 1;
        else {
          const u = unitFactor(s.unit, f.unit);
          if (u === null) continue;
          k = u;
        }
      } else if (s.unit && !f.unit && s.unit !== "x") continue;
      else if (f.kind === "percent" && s.unit !== "%") continue;
      const v = f.value / k; // in the units the sentence uses
      const own = (exactly.get(f) ?? f.value) / k;
      if (
        Math.abs((signed ? Math.abs(own) : own) - (signed ? Math.abs(s.value) : s.value)) > tol &&
        Math.abs((signed ? Math.abs(v) : v) - (signed ? Math.abs(s.value) : s.value)) > tol
      )
        continue;
      let q = 0;
      for (const [n, low] of texts.entries()) {
        const kw = KIND[f.kind]?.test(low),
          rival = RIVAL[f.kind]?.test(low) && !kw;
        let x = kw ? 1 : rival ? 0.15 : f.kind === "mean" ? 0.7 : 0.45;
        const col = f.kind === "count" ? f.cols : f.cols.slice(0, f.kind === "slope" || f.kind === "link" ? 2 : 1);
        const nm = col.flatMap(stemsOf);
        x *= nm.some((z) => low.includes(z)) || (f.unit && s.unit && f.unit !== "%" && f.unit !== "points") ? 1 : 0.62;
        for (const c of f.conds) {
          const z = stemsOf(c.value);
          if (/^[\d.]+%?$/.test(c.value) && c.op === "=") {
            x *= new RegExp(`(?<![\\d.])${c.value.replace(".", "\\.").replace("%", "")}(?![\\d.]*\\d)`).test(low) ? 0.98 : 0.45;
            continue;
          }
          x *= !z.length || z.some((y) => low.includes(y)) || (c.op !== "=" && c.op !== "!=") || (c.op === "!=" && low.includes("without")) ? 0.97 : 0.6;
        }
        if (f.parts) x *= 0.97;
        // "The difference in differences" is about each place's change; a column called "… before" is about the start.
        if (/ change$/.test(f.cols[0] ?? "")) x *= /change|difference|rose|fell|went|rise|up\b/.test(low) ? 1.1 : 0.8;
        else if (/ (before|after)$/.test(f.cols[0] ?? "")) x *= low.includes(f.cols[0]!.split(" ").pop()!) ? 1 : 0.7;
        if (f.kind === "count" && f.conds.some((c) => /^no$/i.test(c.value)) && !/\b(not|no|never|without|none)\b|n['’]t\b/.test(low)) x *= 0.6;
        if (f.kind === "count" && !s.of) x *= low.includes(` ${f.of} `) ? 0.8 : 0.25;
        q = Math.max(q, x * (n ? 0.98 : 1));
      }
      q *=
        (f.cols[0]?.includes(" minus ") && figs === 2 && s.where.some((w) => /\b(by|difference|more|less|gain\w*|\w+er)\b/.test(w.low))
          ? Math.max(base, 0.7)
          : base) *
        (signed && s.value !== 0 && Math.sign(f.value) !== Math.sign(s.value) && s.value < 0 ? 0.6 : 1) *
        (byId.get(f.table)?.made ? 0.97 : 1);
      if (q >= 0.16) f.meets.push({ s, q });
    }
  }
  // Only the facts that fit a stated number best keep it: with thousands of facts, some match by luck.
  const best = new Map<Said, number>();
  for (const f of fs) for (const m of f.meets) best.set(m.s, Math.max(best.get(m.s) ?? 0, m.q));
  for (const f of fs) {
    f.meets = f.meets.filter((m) => m.q >= best.get(m.s)! * 0.8).sort((a, b) => b.s.weight * b.q - a.s.weight * a.q);
    // It prints as the write-up prints it: 2.8, where the file gives 2.83.
    const m = [...f.meets]
        .sort((a, b) => b.s.dp - a.s.dp)
        .find(
          (q) =>
            q.s.figs >= 2 &&
            q.q >= 0.2 &&
            (q.s.unit === f.unit || !q.s.unit || (f.unit === "points" && q.s.unit === "%") || (f.unit === "%" && q.s.unit === "points")),
        ),
      own = exactly.get(f);
    if (m && own !== undefined && !f.of) {
      const now = f.text.split(".")[1]?.match(/^\d+/)?.[0].length ?? 0;
      if (m.s.dp !== now && (m.s.dp < now || round(own, m.s.dp) === m.s.value || round(own, m.s.dp) === -m.s.value)) {
        f.value = round(own, m.s.dp);
        f.text = withUnit(plainNumber(own, m.s.dp), f.unit);
      }
    }
  }
}
/** Unrounded values, where a stated number has fewer figures than the fact prints. */
const exactly = new WeakMap<F, number>();
/** How much of what the write-up says this fact carries. A comparison also carries some of what it compares. */
export const creditOf = (f: F): number =>
  f.meets.reduce((a, m, i) => a + m.s.weight * m.q * (i ? 0.3 : 1), 0) + (f.parts ? 0.3 * (creditOf(f.parts[0]) + creditOf(f.parts[1])) : 0);
export { figures };
export type { Sentence };
