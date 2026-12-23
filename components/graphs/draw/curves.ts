import { paintOf, r1 } from "./marks";
import { footAxis, seg } from "./plane";
import { logTicks, median, nice, scale, ticks } from "./scale";
import type { Graph, Scene, Shade } from "./scene";
import { number, reads, unit, wrap } from "./text";

const short = (s: string) => s.replace(/,(?!\d).*$/, "");

/**
 * `spreads`: how two or three sets of values are spread, on one scale. Each set's rows are counted
 * in equal steps and the counts joined, with a hairline at every step; nothing is smoothed. Under
 * it, every row is a tick, so the few far out can be seen one by one.
 */
export function spreads(s: Scene, g: Graph) {
  const r = g.r,
    by = g.col(r.by),
    log = !!r.log?.length,
    yc = g.col(r.y[0])!;
  const V = r.y.map((n) => g.val(n)),
    sets = by?.levels
      ? by.levels.map((name, k) => ({ name: g.called(name), v: V[0].filter((v, i): v is number => v !== null && by.v![i] === k) }))
      : r.y.map((n, k) => ({ name: short(g.name(n)), v: V[k].filter((v): v is number => v !== null) }));
  const flat = sets.flatMap((q) => q.v),
    t = log ? Math.log : (v: number) => v,
    u = log ? Math.exp : (v: number) => v;
  let lo = Math.min(...flat),
    hi = Math.max(...flat);
  if (log) {
    lo *= 0.92;
    hi *= 1.08;
  } else [lo, hi] = nice(lo > 0 && lo < hi * 0.45 ? 0 : lo, hi, 8);
  const bins = Math.min(s.phone ? 44 : 72, Math.max(16, Math.round(Math.sqrt(Math.min(...sets.map((q) => q.v.length))) * 1.6))),
    step = (t(hi) - t(lo)) / bins;
  const share = sets.map((q) => {
    const n = new Array<number>(bins).fill(0);
    for (const v of q.v) n[Math.min(bins - 1, Math.max(0, Math.floor((t(v) - t(lo)) / step)))]++;
    return n.map((c) => (100 * c) / q.v.length);
  });
  const most = Math.max(...share.flat()),
    counts = sets.map((q, k) => share[k].map((p) => Math.round((p * q.v.length) / 100)));
  const left = s.phone ? 6 : 8,
    right = s.w - left,
    top = s.head + (s.words ? s.tag * 1.3 * sets.length + 8 : 4),
    high = s.tall ? s.tall * 0.62 : s.phone ? 190 : 260,
    foot = top + high;
  const x = scale(lo, hi, left, right, log),
    y = scale(0, most, foot, top),
    last = sets.length - 1,
    shade = (k: number): Shade => (k === last ? "strong" : "soft");
  const mids = (k: number) => share[k].map((p, j): [number, number] => [x(u(t(lo) + (j + 0.5) * step)), y(p)]);
  s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
  sets.forEach((_, k) => {
    const p = mids(k),
      on = k === last ? "groups" : "marks",
      c = `gx-s-${k === last ? "strong" : "deep"}`;
    s.line(
      on,
      p
        .filter((q) => q[1] < foot - 0.4)
        .map(([a, b]) => `M${r1(a)} ${r1(foot)}V${r1(b)}`)
        .join(""),
      `gx-hair gx-s-${k === last ? "strong" : "soft"} gx-faded`,
    );
    s.line(on, `M${p.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}`, `gx-run ${c}${k === 1 && last === 2 ? " gx-dots" : ""}`);
    for (const [a, b] of p.flatMap((q, j) => (j ? seg(p[j - 1], q, 5) : [q]))) {
      if (b < foot - 3) s.room.hold({ x: a - 1.5, y: b - 1.5, w: 3, h: 3 }, "line");
      for (let q = b; q < foot; q += 8) s.room.dot(a, q, 1.5);
    }
  });
  // Every row, one fine dot each, scattered across its set's band so none hides another.
  const band = s.phone ? 28 : 34;
  let ry = foot + 10;
  const thin = (v: number[]) => {
    const cap = !s.words ? 220 : [s.look.soft, s.look.strong].some((k) => ["line", "fill"].includes(paintOf(k))) ? 150 : 400;
    if (v.length > cap) s.said[0] = `${sets.every((q) => q.v.length > cap) ? "Each set shows" : "Sets show up to"} ${number(cap)} dots, chosen evenly`;
    return v.length <= cap ? v : v.filter((_, i) => Math.floor((i * cap) / v.length) !== Math.floor(((i - 1) * cap) / v.length));
  };
  sets.forEach((q, k) => {
    s.marks(
      k === last ? "groups" : "marks",
      k === last ? "strong" : "soft",
      thin(q.v).map((v, i): [number, number] => [x(v), ry + 2 + ((i * 0.61803) % 1) * (band - 8)]),
      (s.look.dot / 2) * (q.v.length > 700 ? 0.55 : 0.9),
    );
    ry += band;
  });
  const ts = log ? logTicks(lo, hi, s.phone ? 6 : 9) : ticks(lo, hi, s.phone ? 5 : 9);
  const end = footAxis(s, x, ts, ry, left, right, g.title(r.y[0]), { gap: 1 });
  if (log) s.said.push("The scale is logarithmic");
  s.said.push(`Counted in ${bins} equal steps${log ? " on that scale" : ""}`);
  const all = { x: 0, y: 0, w: s.w, h: foot - 4 };

  // The marked values, one for each set, joined by an arrow: from the first set to the last.
  const mark = g.fact(r.mark),
    pair = mark
      ? sets.map((q, k) => r.facts.find((f) => f.kind === mark.kind && f.cols[0] === mark.cols[0] && (by ? g.group(f.where) === k : f.cols[0] === r.y[k])))
      : [];
  const meds = sets.map((q) => median(q.v));
  // Medians, each named at the head of its own line: the names step down one line at a time, so none is read as another's.
  const close = Math.abs(x(meds[0]!) - x(meds[last]!)) < 6,
    mdp = reads(meds, (yc.dp ?? 0) - 1 < 0 ? 0 : (yc.dp ?? 0)),
    txt = (k: number) => unit(number(meds[k]!, Math.min(mdp, yc.dp ?? 0)), yc.unit),
    rise = sets.map(() => y(most) - 8);
  const steps = (() => {
    if (close || !s.words) return null;
    const row = s.tag * 1.3,
      w = sets.map((q, k) => 16 + s.m(q.name, s.tag, "b") + s.m(` median ${txt(k)}`, s.tag, "r")),
      by = meds.map((_, k) => k).sort((a, b) => meds[a]! - meds[b]!),
      X = (k: number) => x(meds[k]!);
    const way = by.every((k) => X(k) + 8 + w[k]! <= s.w)
      ? 1
      : by.every((k) => X(k) - 8 - w[k]! >= 0)
        ? -1
        : by.length === 2 && X(by[0]!) - 8 - w[by[0]!]! >= 0 && X(by[1]!) + 8 + w[by[1]!]! <= s.w
          ? 0
          : null;
    if (way === null) return null;
    const down = way < 0 ? [...by].reverse() : by;
    return down.map((k, n) => ({ k, y: top - 6 - row * (way === 0 ? 1 : down.length - n), left: way < 0 || (way === 0 && n === 0) }));
  })();
  for (const q of steps ?? []) {
    rise[q.k] = q.y + 2;
    const px = x(meds[q.k]!),
      a = s.m(sets[q.k]!.name, s.tag, "b"),
      b = s.m(` median ${txt(q.k)}`, s.tag, "r"),
      l = q.left ? px - 8 - a - b : px + 24;
    s.marks("groups", q.k === last ? "strong" : "soft", [[l - 11, q.y + s.tag * 0.62]], 4.5);
    s.write("groups", [{ text: sets[q.k]!.name, weight: "b" }], l, q.y, "start", { halo: true });
    s.write("groups", [{ text: `median ${txt(q.k)}` }], l + a + s.m(" ", s.tag, "r"), q.y, "start", { halo: true });
  }
  const ends = pair.map((f) => f?.value),
    told = ends.length > 1 && ends.every((v) => v !== undefined) && mark!.kind !== "median";
  if (told) {
    const k95 = mark!.kind === "p95" || pair[0]!.kind === "p95",
      avg = pair[0]!.kind === "mean";
    if (k95 || avg) s.said.push(k95 ? "95% are under the black lines" : "The black lines are averages");
    const a = x(ends[0]!),
      b = x(ends[last]!),
      yy = top + high * 0.3,
      dir = Math.sign(b - a) || 1;
    s.line("finding", `M${r1(a)} ${r1(foot)}V${r1(yy)}M${r1(b)} ${r1(foot)}V${r1(yy)}`, "gx-mean");
    for (const v of [a, b]) for (const [p, q] of seg([v, yy], [v, foot], 30)) s.room.hold({ x: p - 1, y: q - 3, w: 2, h: 6 }, "line");
    s.line("finding", `M${r1(a)} ${r1(yy)}H${r1(b)}M${r1(b - dir * 8)} ${r1(yy - 5)}L${r1(b)} ${r1(yy)}L${r1(b - dir * 8)} ${r1(yy + 5)}`, "gx-arrow");
    const size = s.phone ? 20 : 26,
      wa = s.m(pair[0]!.text, size, "f"),
      wb = s.m(pair[last]!.text, size, "f"),
      ly = yy - size * 1.24 - 5;
    // A number is moved along until no median's line runs through it, as long as it still stands over its own.
    const off = (own: number, w: number, at: number) => {
      for (const v of meds.map(x))
        if (Math.abs(v - own) > 6 && Math.abs(v - at) < w / 2 + 5) {
          const to = v < own ? v + w / 2 + 6 : v - w / 2 - 6;
          if (Math.abs(to - own) <= w / 2 && to - w / 2 >= 0 && to + w / 2 <= s.w && !(near && Math.sign(to - at) === Math.sign((own === a ? b : a) - own)))
            return to;
        }
      return at;
    };
    const near = Math.abs(a - b) < (wa + wb) / 2 + 12,
      ax = off(a, wa, Math.min(s.w - wa / 2, Math.max(wa / 2, a + (near ? (-dir * ((wa + wb) / 2 + 12 - Math.abs(a - b))) / 2 : 0)))),
      bx = off(b, wb, Math.min(s.w - wb / 2, Math.max(wb / 2, b + (near ? (dir * ((wa + wb) / 2 + 12 - Math.abs(a - b))) / 2 : 0))));
    s.write("finding", [{ text: pair[0]!.text, size, weight: "f" }], ax, ly, "middle", { halo: true });
    s.write("finding", [{ text: pair[last]!.text, size, weight: "f" }], bx, ly, "middle", { halo: true });
    s.room.hold({ x: Math.min(a, b), y: yy - 2, w: Math.abs(a - b), h: 4 }, "line");
    const said = g.note(),
      note = said
        ? [said.big && !pair.some((f) => f!.text === said.big) ? said.big : "", said.text, said.chance].filter(Boolean).join(said.chance ? ". " : " ")
        : "",
      mx = (a + b) / 2;
    if (note) {
      const max = s.phone ? 150 : 230,
        L = [wrap(note, max, s.tag, "r", s.m).map((text) => ({ text })), wrap(note, max * 0.7, s.tag, "r", s.m).map((text) => ({ text }))];
      s.callout("finding", L, { x: mx, y: ly + size * 0.6, r: size * 0.6 }, { ...all, y: 0 }, { must: true, line: false, near: 2, far: 90, prefer: [0, -1] });
    }
  }
  meds.forEach((v, k) => {
    s.line("guides", `M${r1(x(v))} ${r1(foot)}V${r1(rise[k]!)}`, "gx-guide gx-dots");
    for (const [p, q] of seg([x(v), foot], [x(v), rise[k]!], 30)) s.room.hold({ x: p - 1, y: q - 4, w: 2, h: 8 }, "line");
  });
  if (s.words) {
    if (close)
      s.callout("guides", [[{ text: `Median ${txt(0)}`, weight: "b" }, { text: `then ${txt(last)}` }]], { x: x(meds[0]), y: y(most) - 2, r: 3 }, all, {
        line: false,
        near: 5,
        far: 120,
        prefer: [-1, 0],
        must: true,
        loose: true,
      });
    sets.forEach((q, k) => {
      if (steps) return;
      if (!close) {
        s.callout("groups", [[{ text: q.name, weight: "b" }, { text: `median ${txt(k)}` }]], { x: x(meds[k]), y: y(most) - 2, r: 3 }, all, {
          line: false,
          near: 5,
          far: 200,
          prefer: [k ? 1 : -1, 0],
          must: true,
          loose: true,
        });
        return;
      }
      // Named where this set stands furthest clear of the others.
      const p = mids(k),
        j = p.reduce(
          (b, _, i) =>
            share[k][i] - Math.max(...share.map((o, m) => (m === k ? 0 : o[i]))) > share[k][b] - Math.max(...share.map((o, m) => (m === k ? 0 : o[b]))) ? i : b,
          0,
        ),
        far = p
          .map((_, i) => i)
          .filter((i) => share[k][i] > 0.25 && x(meds[k]) + 40 < p[i][0] && share[k][i] > 1.5 * Math.max(...share.map((o, m) => (m === k ? 0 : o[i])))),
        i = far.length ? far.reduce((a, b) => (share[k][b] > share[k][a] ? b : a)) : j;
      s.callout("groups", s.named(q.name), { x: p[i][0], y: p[i][1], r: 2 }, all, {
        near: 8,
        far: 200,
        must: true,
        loose: true,
        say: `The ${k === last ? "darker" : "lighter"} line is ${q.name}`,
      });
    });
  }
  s.h = Math.max(s.h, end + 2);
  const hx: number[] = [],
    hy: number[] = [],
    hs: Shade[] = [],
    hk: [number, number][] = [];
  sets.forEach((_, k) =>
    mids(k).forEach(([a, b], j) => {
      if (!counts[k][j]) return;
      hx.push(a);
      hy.push(b);
      hs.push(shade(k));
      hk.push([k, j]);
    }),
  );
  s.hits = {
    x: hx,
    y: hy,
    shade: hs,
    steps: hk.map((_, i) => i).sort((a, b) => hx[a] - hx[b]),
    read: (q) => {
      const [k, j] = hk[q],
        a = u(t(lo) + j * step),
        b = u(t(lo) + (j + 1) * step),
        dp = a < 10 ? (yc.dp ?? 0) : 0;
      return {
        title: `${number(a, dp)} to ${unit(number(b, dp), yc.unit)}`,
        rows: [{ shade: shade(k), text: `${number(counts[k][j])} of ${number(sets[k].v.length)}` }, { text: sets[k].name }],
      };
    },
  };
}
