import { levelsIn } from "@/lib/graphs/stretches";
import { r1, radius } from "./marks";
import { footAxis, frame, heart, leftAxis, leftRoom, nameRoom, nameRows, order, seg, tickSize } from "./plane";
import { keyed, noteLine, turned } from "./kit";
import { levels, mainStep } from "./levels";
import { moment } from "./parts";
import { dateTicks, logTicks, mean, median, nice, scale, ticks, undated, type Scale, startsAt } from "./scale";
import { DOT, LEAD, type Graph, type Note, type Scene, type Shade } from "./scene";
import { cell, date, dateShow, day, howOf, month, number, unit, wrap } from "./text";

const short = (s: string) => s.replace(/,(?!\d).*$/, "");
const path = (p: [number, number][]) => (p.length ? `M${p.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}` : "");

/** `time`: one or two measures along time, or two groups of rows, with a window to open when the run is long. */
export function time(s: Scene, g: Graph, open?: [number, number]) {
  const r = g.r,
    xc = g.col(r.x)!,
    X = g.val(r.x!),
    by = g.col(r.by),
    ys = r.y.slice(0, 2),
    Y = ys.map((n) => g.val(n)),
    yc = g.col(ys[0])!,
    log = !!r.log?.includes("y"),
    z = tickSize(s);
  const rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (X[i] !== null && Y.every((v) => v[i] !== null)) rows.push(i);
  rows.sort((a, b) => X[a]! - X[b]!);
  const xs = rows.map((i) => X[i]!),
    show = xc.type === "date" ? dateShow(xc.v!) : null,
    windowed =
      !!(open ?? r.window) && rows.length >= 400 && s.words && !((s.tall && s.tall < 340) /* a strip and an open window under it need two heights */);
  const facts = (r.steps ?? []).map((id) => g.fact(id)).filter((f) => !!f),
    picked = g.picked(),
    L = g.leads(),
    group = by
      ? L && L.length < 2
        ? (L[0] ?? (rows.length > new Set(xs).size * 3 ? by.levels!.length - 1 : null))
        : L
          ? by.levels!.length - 1
          : (g.group(g.fact(r.mark)?.where) ?? by.levels!.length - 1)
      : null;
  const all = rows.flatMap((i) => Y.map((v) => v[i]!));
  let lo = Math.min(...all),
    hi = Math.max(...all);
  if (!log && r.guide?.axis !== "x")
    for (const v of g.lines()) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  if (log) {
    lo *= 0.88;
    hi *= 1.14;
  } else [lo, hi] = nice(lo > 0 && lo < hi * 0.35 && !r.flip ? 0 : lo, hi, 5);
  const yt = log ? logTicks(lo, hi, 5) : ticks(lo, hi, 5),
    left = leftRoom(s, yt),
    mid = (r.centre ?? (r.facts.some((f) => f.kind === "mean" || f.kind === "diff") ? "mean" : "median")) === "mean" ? mean : median,
    /* What went and came back is told by its levels, each over its own steps (stretches.ts), while the rows are the ones they came from. */
    turn = s.words && r.set?.levelsN === g.n ? levelsIn((r.set.levels ?? []) as number[]) : [],
    told = by && s.words && !turn.length ? by.levels!.slice(0, 2).map((_, k) => fromTo(rows, X, Y[0]!, by.v!, k, mid, yc.dp ?? 0, yc.unit)) : [],
    own = !by && ys.length > 1 && facts.length > 1 && facts.every((f) => ys.includes(f.cols[0])) && s.words,
    ownW = own
      ? Math.max(
          ...facts.flatMap((f) => [
            s.m(f.text, s.phone ? 17 : 22, "f"),
            ...wrap(short(g.name(f.cols[0])), s.phone ? 74 : 110, s.tag, "b", s.m).map((t) => s.m(t, s.tag, "b")),
          ]),
        ) + 12
      : 0,
    tags = by && s.words ? by.levels!.slice(0, 2).map((n) => wrap(g.called(n), s.phone ? 92 : 140, s.tag, "b", s.m)) : [],
    tagW = own
      ? ownW
      : tags.length
        ? Math.max(...tags.flat().map((n) => s.m(n, s.tag, "b") + DOT), ...told.map((n) => (n ? s.m(n, s.tag, "r") + DOT : 0))) + 12
        : 0,
    margin = tagW > 0 && tagW < (own ? (s.phone ? 84 : 150) : s.phone ? 106 : 154) && tags.every((t) => t.length < 4),
    right = s.w - 4 - (margin ? tagW : 0);
  // Two lines whose names are too wide for the margin are named over the plot instead, each beside a mark of its own shade.
  const title = turned(g, r.names.measure ?? g.title(ys[0])),
    over = nameRows(s, title).length * z * LEAD,
    key =
      tags.length > 0 && (windowed || !margin)
        ? keyed(
            s,
            by!.levels!.slice(0, 2).map((n, k) => [k === group ? "strong" : "soft", g.called(n)]),
            undefined,
            over ? over + 6 : 0,
            4.5,
          )
        : 0,
    top = (key ? key + 14 : nameRoom(s, title)) + (windowed ? 0 : s.head);
  const high = s.tall ? s.tall - top - (s.words ? 52 : 6) : windowed ? (s.phone ? 120 : 130) : s.phone ? 270 : 340,
    foot = top + high;
  const gap = xs.length > 1 ? (xs[xs.length - 1] - xs[0]) / Math.max(1, new Set(xs).size - 1) : 1,
    pad = windowed ? ((xs[xs.length - 1] - xs[0]) * 10) / (s.w - 80) : gap * 0.6;
  const x = scale(xs[0] - pad, xs[xs.length - 1] + pad, left + 2, right - 2),
    y = r.flip ? scale(lo, hi, top, foot, log) : scale(lo, hi, foot, top, log);
  const range: [number, number] = [xs[0], xs[xs.length - 1]];
  leftAxis(s, y, windowed ? yt.filter((_, i) => i % 2 === 0 || yt.length < 4) : yt, left, right, title, 0, { grid: true });
  frame(s, left, top, right, foot);
  if (!log && lo > 0 && !r.flip)
    s.said.push(startsAt(lo, windowed ? yt.filter((_, i) => i % 2 === 0 || yt.length < 4) : yt, (t) => unit(t, yc.unit)));
  if (log) s.said.push("The upright scale is logarithmic");
  const xt = (a: number, b: number) =>
    show
      ? dateTicks(a, b, s.phone ? 5 : 8, show)
      : ticks(a, b, s.phone ? 5 : 8, xc.type === "order" || !!xc.levels).flatMap((t) =>
          !xc.levels ? [t] : xc.levels[t.v] ? [{ ...t, text: xc.levels[t.v]! }] : [],
        );
  // The strip's own dates give way to the window's lines and its handle, and the window's scale says the year for them.
  const along = xt(range[0], range[1]),
    w0 = windowed ? (open ?? r.window!) : null,
    a0 = w0 ? x(w0[0]) - 5 : 0,
    b0 = w0 ? Math.max(x(w0[1]), x(w0[0]) + 6) + 5 : 0,
    hid = w0
      ? [
          [a0, a0],
          [b0, b0],
          [(a0 + b0) / 2 - 31, (a0 + b0) / 2 + 31],
        ]
      : [];
  let end = footAxis(
    s,
    x,
    along.map((t) => {
      const c = x(t.v),
        w = s.m(t.text, z, "r") / 2 + 4;
      return hid.some(([a, b]) => c + w > a! && c - w < b!) ? { ...t, text: "" } : t;
    }),
    foot,
    left,
    right,
    windowed ? "" : show ? undated(range[0], range[1], along, show) : g.title(r.x!),
  );
  const named = Math.max(key, Math.max(1, nameRows(s, title).length) * z * LEAD),
    box = { x: left + 2, y: s.words ? named + 4 : 0, w: right - left - 2, h: foot - named - 8 };

  const rad = radius(rows.length * ys.length, s.look.dot, s.phone),
    jitter = by && rows.length > new Set(xs).size * 2 ? Math.min(5, Math.abs(x(xs[0] + gap) - x(xs[0])) * 0.2) : 0;
  const strong = (i: number, k: number) => (ys.length > 1 ? k === 1 : by ? by.v![i] === group : !!picked?.[i]);
  const pts: { i: number; k: number; p: [number, number] }[] = [];
  for (const i of rows)
    ys.forEach((_, k) => pts.push({ i, k, p: [x(X[i]!) + (jitter ? (by!.v![i] === group ? jitter : -jitter) : 0), y(Y[k][i]!)] }));

  // Between two measures, or two groups' middles, a hairline shows the difference at every step.
  if (ys.length > 1) {
    let better = "",
      worse = "";
    for (const i of rows) {
      const a = y(Y[0][i]!),
        b = y(Y[1][i]!),
        d = `M${r1(x(X[i]!))} ${r1(y(Y[0][i]!))}V${r1(y(Y[1][i]!))}`;
      for (let q = Math.min(a, b); q < Math.max(a, b); q += 8) s.room.dot(x(X[i]!), q);
      if (Y[1][i]! <= Y[0][i]!) better += d;
      else worse += d;
    }
    s.line("groups", better, "gx-hair gx-s-soft");
    s.line("groups", worse, "gx-hair gx-s-quiet");
  }
  const single = pts.length === rows.length && new Set(xs).size === rows.length && !r.window && !by;
  // Many days with each stretch's average over them: a day is a stem from nought, and no line zigzags through the words.
  const stems = single && rows.length > 20 && facts.length > 1 && lo === 0 && !log && !r.flip && (right - left) / rows.length >= 2.5;
  if (stems) {
    s.line(
      "marks",
      pts
        .filter((q) => !strong(q.i, q.k))
        .map((q) => `M${r1(q.p[0])} ${r1(foot)}V${r1(q.p[1])}`)
        .join(""),
      "gx-hair gx-s-soft",
    );
    s.line(
      "marks",
      pts
        .filter((q) => strong(q.i, q.k))
        .map((q) => `M${r1(q.p[0])} ${r1(foot)}V${r1(q.p[1])}`)
        .join(""),
      "gx-hair gx-s-strong",
    );
    for (const q of pts) for (const [a, b] of seg([q.p[0], foot], q.p, 8)) s.room.dot(a, b, 0.5);
  } else if (single && rows.length <= 400) {
    s.line("marks", path(pts.map((q) => q.p)), "gx-hair gx-s-soft");
    pts.forEach((q, j) => {
      if (j) {
        if (rows.length <= 60) s.room.line(pts[j - 1]!.p, q.p, 1, true);
        for (const [a, b] of seg(pts[j - 1].p, q.p, 8)) s.room.dot(a, b, 0.5);
      }
    });
  }
  for (const q of pts) s.room.dot(q.p[0], q.p[1], strong(q.i, q.k) ? 6 : 1);
  const hot = pts.filter((q) => strong(q.i, q.k)),
    many = ys.length > 1 || !!by;
  s.marks(
    "marks",
    "soft",
    pts.filter((q) => !strong(q.i, q.k)).map((q) => q.p),
    by ? rad * 0.8 : rad,
  );
  s.marks(
    many ? "groups>marks" : "finding",
    "strong",
    hot.map((q) => q.p),
    by ? rad * 0.8 : rad * (windowed ? 1.7 : 1.2),
    { halo: !by && hot.length <= 40 },
  ); // Hundreds of halos would cut a level line into dashes.

  const mids: { name: string; pts: [number, number][]; strong: boolean }[] = [];
  if (by?.levels) {
    const centre = mid,
      vs = [...new Set(xs)],
      few = rows.length <= vs.length * 4;
    by.levels.slice(0, 2).forEach((name, k) =>
      mids.push({
        name: g.called(name),
        strong: k === group,
        pts: vs.flatMap((v): [number, number][] => {
          const q = rows.filter((i) => X[i] === v && by.v![i] === k).map((i) => Y[0][i]!);
          return q.length ? [[x(v), y(centre(q))]] : [];
        }),
      }),
    );
    // The gap is ruled at each step only where few readings stand there: among many, the rules bury both lines.
    if (few)
      s.line(
        "groups>groups",
        mids[0].pts.map(([a, b], j) => (mids[1].pts[j] ? `M${r1(a)} ${r1(b)}V${r1(mids[1].pts[j][1])}` : "")).join(""),
        "gx-hair gx-s-ink",
      );
    // A word never lies on one of these, and a joining line may cross them.
    if (few)
      mids[0].pts.forEach((p, j) => {
        if (mids[1].pts[j]) s.room.line(p, [p[0], mids[1].pts[j]![1]], 1, true);
      });
    for (const m of mids) {
      s.line("groups>groups", path(m.pts), `gx-run ${m.strong ? "gx-s-strong" : "gx-s-deep"}`);
      m.pts.forEach((q, j) => {
        if (j) s.room.line(m.pts[j - 1]!, q, 2);
      });
    }
    s.said.push(`Lines join the ${centre === mean ? "averages" : "medians"}`);
  }
  let nameLine: ((first?: boolean) => boolean | void) | undefined;
  if (r.guide?.kind === "level") {
    const f = g.value(r.guide.at);
    if (f && r.guide.axis === "x") nameLine = moment(s, x(f.value), top - s.head, foot, r.guide.name ?? f.text, box);
    else if (f) {
      const ls = g.lines().filter((v) => v >= lo && v <= hi),
        at = ls.at(-1);
      if (ls.length > 1) s.line("guides", path(seg([left, y(ls[0])], [right, y(ls[0])])), "gx-guide");
      const d = at === undefined ? [] : seg([left, y(at)], [right, y(at)]);
      if (d.length) s.line("guides", path(d), "gx-guide");
      if (d.length) {
        s.room.line(d[0]!, d.at(-1)!, 1, true);
        nameLine = (first) => s.lineName(r.guide!.name ?? f.text, d, box, 5, first);
      }
    }
  }

  // Before, soon after and at the end: a short dark line at each level, with its number over or under it.
  if (turn.length && !log) {
    s.said.push(`The short black lines are ${r.set!.levelsOf ? `${g.called(String(r.set!.levelsOf))}\u2019s` : "the"} averages`);
    const dp = Number(r.set!.levelsDp ?? 0),
      one1 = (by ? mids.find((q) => q.strong) : null)?.pts ?? [];
    turn.forEach((l, j) => {
      const half = Math.min(9, Math.abs(x(xs[0]! + gap) - x(xs[0]!)) * 0.3),
        [a, b] = [x(l.from) - half, x(l.to) + half],
        at = y(l.v);
      s.line("finding", `M${r1(a)} ${r1(at)}H${r1(b)}`, "gx-run gx-s-ink");
      s.room.line([a, at], [b, at], 2);
      const t = unit(number(l.v, dp), yc.unit),
        size = s.phone ? 17 : 21,
        line = { text: t, size, weight: "f" as const },
        w = s.m(t, size, "f"),
        /* Off the side the line it belongs to comes from least. */
        ups = one1.filter((q) => q[0] >= a - 2 && q[0] <= b + 2 && q[1] < at).length,
        downs = one1.filter((q) => q[0] >= a - 2 && q[0] <= b + 2 && q[1] > at).length,
        lower = j > 0 && turn[0]!.v > l.v ? ups >= downs : ups > downs,
        spots = [0, 14, 28, 42, 56].flatMap((d) =>
          [lower, !lower].flatMap((u) =>
            [0.5, 0.15, 0.85].map((f) => ({
              x: Math.max(left + 2, Math.min(right - w, a + (b - a) * f - w / 2)),
              y: u ? at + 5 + d : at - size * LEAD - 3 - d,
              w,
              h: size * LEAD,
            })),
          ),
        ),
        spot =
          spots.find((q) => q.y > top && q.y + q.h < foot && s.room.free(q, 2) && !s.room.under(q)) ??
          spots.find((q) => q.y > top && q.y + q.h < foot && s.room.free(q, 1));
      if (spot) s.write("finding", [line], spot.x, spot.y, "start", { halo: true });
      else s.below.push(`${t} at ${number(l.from, xc.dp ?? 0)}${l.to > l.from ? ` to ${number(l.to, xc.dp ?? 0)}` : ""}.`);
    });
  }

  // Where the finding is one of the level lines, its own number is the large one and the note stands with it.
  const main = facts.length && !by && !own && !windowed ? mainStep(g, facts) : -1,
    label =
      facts.length && !by ? levels(s, g, facts, x, y, [range[0] - pad * 0.7, range[1] + pad * 0.7], box, own ? right + 8 : undefined, main) : null;

  const noted = g.noted(),
    at0 = noted ? pts.filter((q) => noted.rows.includes(q.i) && (!noted.col || ys[q.k] === noted.col)) : [],
    H = at0.length && at0.length < pts.length ? at0 : picked ? pts.filter((q) => picked[q.i]) : [],
    note = main >= 0 ? null : g.note();
  if (windowed)
    end = opened(s, g, { rows, X, Y, xs, x, y, yt, left, right, top, foot, end, log, show, open: open ?? r.window!, rad, strong, note, picked });
  else if (note) {
    // A difference between two lines is joined to the gap itself, a little after the change.
    // A change along one line, or in one group, is told at that line's end.
    const D = g.fact(r.mark),
      whose =
        D?.kind === "diff"
          ? D.parts?.length === 2
            ? D.parts.map((id) => g.group(g.fact(id)?.where))
            : D.cols[1] === r.by && !D.cols.includes(r.x!)
              ? []
              : [g.group(D.where), g.group(D.where)]
          : [],
      along1 = mids.length === 2 && whose.length === 2 && whose[0] !== null && whose[0] === whose[1] ? mids[whose[0]!]?.pts.at(-1) : undefined;
    const gapped = mids.length === 2 && D?.kind === "diff" && !along1,
      since = r.guide?.axis === "x" ? (g.value(r.guide.at)?.value ?? xs[0]) : xs[0];
    // The gap is joined at either of its ends, so the line to it crosses neither of the two.
    const from = gapped ? mids[0].pts.findIndex(([a]) => a > x(since)) + 1 : 0,
      gaps = gapped
        ? [0, 1, 2, -1].flatMap((k) => {
            const p = mids[0].pts[from + k],
              q = p && mids[1].pts.find(([a]) => Math.abs(a - p[0]) < 0.01);
            return q && p[0] > x(since) ? [p, q].sort((a, b) => a[1] - b[1]) : [];
          })
        : [];
    const c =
        along1 ??
        (gapped
          ? middle(mids[0].pts, mids[1].pts, from)
          : tip(g, pts, Y, picked) || H.length
            ? (tip(g, pts, Y, picked) ?? heart(H.map((q) => q.p)))
            : heart(hot.length ? hot.map((q) => q.p) : pts.map((q) => q.p))),
      max = s.phone ? 140 : 200;
    if (H.length && H.length <= 3 && !gapped) for (const q of H) s.ring("finding", q.p[0], q.p[1], rad * 1.2 + 3.2);
    s.tell(
      (m, small) => s.noteLines(note, m, small),
      max,
      gaps.length ? gaps.map((q) => ({ x: q[0], y: q[1], r: 3 })) : { x: c[0], y: c[1], r: 3 },
      { ...box, y: top - s.head + 2, h: foot - top + s.head - 6 },
      { say: noteLine(g, note) },
    );
  }
  // A limit's name that has no place on one line of words waits for the averages' own: they have only their own stretch to stand at.
  const waits = nameLine?.(true) === false;
  label?.();
  if (waits) nameLine!();
  if (s.words && !windowed) {
    if (mids.length && !key) {
      // Each line is named where it ends, in the margin kept for it.
      const h = s.tag * LEAD,
        e = mids
          .map((m, k) => ({
            m,
            l: [...tags[k]!.map((text) => ({ text, weight: "b" as const })), ...(told[k] ? [{ text: told[k]! }] : [])],
            y: m.pts[m.pts.length - 1][1] - (tags[k]!.length * h) / 2,
          }))
          .sort((a, b) => a.y - b.y);
      const over = e.length > 1 ? e[0]!.y + e[0]!.l.length * h + 2 - e[1]!.y : 0;
      if (over > 0) {
        e[0]!.y -= over / 2;
        e[1]!.y += over / 2;
      }
      // A name has a piece of its own line before it. A dot there would be read as one more reading.
      for (const q of e) {
        s.write("groups>groups", q.l, right + 8 + DOT, q.y);
        s.line("groups>groups", `M${r1(right + 8)} ${r1(q.y + s.tag * 0.64)}h9`, `gx-run ${q.m.strong ? "gx-s-strong" : "gx-s-deep"}`);
      }
    } else if (!by && ys.length > 1 && !(facts.length > 1 && facts.every((f) => ys.includes(f.cols[0]))))
      ys.forEach((n, k) => {
        const p = pts.filter((q) => q.k === k),
          best = p.reduce((a, b) => ((k ? b.p[1] > a.p[1] : b.p[1] < a.p[1]) ? b : a));
        s.callout("groups>marks", s.named(short(g.name(n))), { x: best.p[0], y: best.p[1], r: rad }, box, { near: 10, far: 200 });
      });
  }
  s.h = Math.max(s.h, end + 2);
  if (!windowed)
    s.hits = {
      x: pts.map((q) => q.p[0]),
      y: pts.map((q) => q.p[1]),
      shade: pts.map((q) => (strong(q.i, q.k) ? "strong" : "soft")),
      steps: order(
        pts.map((_, i) => i),
        (H.length ? H : hot.length ? hot : pts).map((q) => pts.indexOf(q)),
        pts.map((q) => q.p[0]),
        pts.map((q) => -q.p[1]),
      ),
      read: (j) => said(g, pts[j].i, ys, strong),
    };
}
/** "8.4 to 11.2": one line's first average and its last, under its name. Null where fewer than three readings stand at either end. */
function fromTo(
  rows: number[],
  X: (number | null)[],
  Y: (number | null)[],
  by: (number | null)[],
  k: number,
  mid: (v: number[]) => number,
  dp: number,
  u?: string,
): string | null {
  const mine = rows.filter((i) => by[i] === k),
    at = (x: number | null) => mine.filter((i) => X[i] === x).map((i) => Y[i]!),
    a = at(X[mine[0]!] ?? null),
    b = at(X[mine[mine.length - 1]!] ?? null);
  if (!mine.length || a.length < 3 || b.length < 3 || X[mine[0]!] === X[mine[mine.length - 1]!]) return null;
  const p = mid(a),
    q = mid(b),
    big = Math.max(Math.abs(p), Math.abs(q)),
    d = big >= 100 ? 0 : Math.min(dp + 1, big >= 10 ? 1 : 2);
  return `${number(p, d)} to ${unit(number(q, d), u)}`;
}
const middle = (a: [number, number][], b: [number, number][], at: number): [number, number] => {
  const j = Math.max(0, Math.min(a.length - 1, b.length - 1, at));
  return [(a[j][0] + b[j][0]) / 2, (a[j][1] + b[j][1]) / 2];
};
function said(g: Graph, i: number, ys: string[], strong: (i: number, k: number) => boolean) {
  const r = g.r,
    xc = g.col(r.x)!,
    by = g.col(r.by),
    when = xc.type === "date" ? cell(xc, i) : `${short(g.name(r.x))} ${cell(xc, i)}`,
    lab = g.label(i);
  if (ys.length > 1)
    return { title: when, rows: ys.map((n, k) => ({ shade: (k ? "strong" : "soft") as Shade, text: `${short(g.name(n))} ${cell(g.col(n)!, i)}` })) };
  return {
    title: cell(g.col(ys[0])!, i),
    rows: [
      { text: lab ? `${lab}, ${when}` : when },
      ...(by ? [{ shade: (strong(i, 0) ? "strong" : "soft") as Shade, text: cell(by, i) }] : []),
      ...howOf(g.col(ys[0])!, i),
    ],
  };
}

/** The one mark that is the smallest or the largest the words give: a number points at the reading it is. */
function tip(
  g: Graph,
  pts: { p: [number, number]; i: number; k: number }[],
  Y: (number | null)[][],
  picked: boolean[] | null,
): [number, number] | null {
  const f = g.fact(g.r.mark),
    k = f && (f.kind === "min" || f.kind === "max") ? g.r.y.indexOf(f.cols[0]!) : -1;
  return k < 0
    ? null
    : (pts.find(
        (q) => (g.r.y.length < 2 || q.k === k) && Math.abs((Y[g.r.y.length < 2 ? 0 : k]![q.i] ?? NaN) - f!.value) < 1e-9 && (!picked || picked[q.i]),
      )?.p ?? null);
}
type Ctx = {
  rows: number[];
  X: (number | null)[];
  Y: (number | null)[][];
  xs: number[];
  x: Scale;
  y: Scale;
  yt: { v: number; text: string }[];
  left: number;
  right: number;
  top: number;
  foot: number;
  end: number;
  log: boolean;
  show: ReturnType<typeof dateShow> | null;
  open: [number, number];
  rad: number;
  strong: (i: number, k: number) => boolean;
  note: Note | null;
  picked: boolean[] | null;
};

/** The open window under the strip: the same rows, close up, joined to the strip by two hairlines. */
function opened(s: Scene, g: Graph, c: Ctx): number {
  const { rows, X, Y, left, right, x, open } = c,
    xc = g.col(g.r.x)!,
    z = tickSize(s),
    t0 = c.end + 34 + s.head,
    high = s.phone ? 230 : 250,
    foot = t0 + high;
  const nx = scale(open[0], open[1], left + 6, right - 6),
    all = rows.filter((i) => X[i]! >= open[0] && X[i]! <= open[1]);
  const a = x(open[0]) - 5,
    b = Math.max(x(open[1]), x(open[0]) + 6) + 5,
    y = g.r.flip ? scale(c.y.lo, c.y.hi, t0, foot, c.log) : scale(c.y.lo, c.y.hi, foot, t0, c.log);
  s.add(
    "guides",
    `<g data-part="window"><path class="gx-veil" d="M${r1(left)} ${r1(c.top - 4)}H${r1(a)}V${r1(c.foot + 4)}H${r1(left)}zM${r1(b)} ${r1(c.top - 4)}H${r1(right)}V${r1(c.foot + 4)}H${r1(b)}z"/><rect class="gx-window" x="${r1(a)}" y="${r1(c.top - 5)}" width="${r1(b - a)}" height="${r1(c.foot - c.top + 10)}"/><path class="gx-l gx-lead" d="M${r1(a)} ${r1(c.foot + 5)}V${r1(c.end + 4)}L${r1(left)} ${r1(t0 - s.head - 6)}M${r1(b)} ${r1(c.foot + 5)}V${r1(c.end + 4)}L${r1(right)} ${r1(t0 - s.head - 6)}"/></g>`,
  );
  for (const t of c.yt) {
    s.line("ground", `M${r1(left)} ${r1(y(t.v))}H${r1(right)}`, "gx-grid");
    s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], left - 8, y(t.v) - z * 0.62, "end");
  }
  const ts = c.show
    ? dateTicks(open[0], open[1], s.phone ? 4 : 8, c.show)
    : ticks(open[0], open[1], s.phone ? 4 : 8, xc.type === "order" || !!xc.levels).flatMap((t) =>
        !xc.levels ? [t] : xc.levels[t.v] ? [{ ...t, text: xc.levels[t.v]! }] : [],
      );
  const end = footAxis(s, nx, ts, foot, left, right, undated(open[0], open[1], ts, c.show), { grid: t0 });
  const pts: { i: number; k: number; p: [number, number] }[] = [];
  for (const i of all) Y.forEach((v, k) => pts.push({ i, k, p: [nx(X[i]!), y(v[i]!)] }));
  const rad = radius(pts.length, s.look.dot, s.phone),
    hot = pts.filter((q) => c.strong(q.i, q.k)),
    bold = rad * 1.3;
  for (const q of pts) {
    s.room.dot(q.p[0], q.p[1]);
    if (c.strong(q.i, q.k) && hot.length <= 60) s.room.hold({ x: q.p[0] - bold, y: q.p[1] - bold, w: 2 * bold, h: 2 * bold }, "mark");
  }
  s.marks(
    "marks",
    "soft",
    pts.filter((q) => !c.strong(q.i, q.k)).map((q) => q.p),
    rad,
  );
  s.marks(
    "finding",
    "strong",
    hot.map((q) => q.p),
    bold,
    { halo: true },
  );
  // What the note is about may lie outside the window: then it is said under the graph, wherever the window goes.
  const spot = tip(g, pts, c.Y, c.picked) ?? (hot.length ? heart(hot.map((q) => q.p)) : null);
  if (c.note && !spot) s.below.push(noteLine(g, c.note));
  if (c.note && spot) {
    const h = spot,
      note = c.note;
    s.tell(
      (m, small) => s.noteLines(note, m, small),
      s.phone ? 140 : 210,
      { x: h[0], y: h[1], r: bold + 1 },
      { x: left + 2, y: t0 - s.head + 2, w: right - left - 4, h: high + s.head - 4 },
      { far: 260, pad: 5, say: noteLine(g, note) },
    );
  }
  const lo = c.xs[0],
    hi = c.xs[c.xs.length - 1],
    show = c.show;
  s.zoom = {
    strip: { x: x(lo), y: c.top - 5, w: x(hi) - x(lo), h: c.foot - c.top + 10 },
    plot: { x: left, y: t0, w: right - left, h: high },
    lo,
    hi,
    window: open,
    min: (hi - lo) / 40,
    jumps: jumps(g, c),
    say: (w) => (show ? `${date(w[0], show)} to ${date(w[1], show)}` : `${number(w[0])} to ${number(w[1])}`),
  };
  s.hits = {
    x: pts.map((q) => q.p[0]),
    y: pts.map((q) => q.p[1]),
    shade: pts.map((q) => (c.strong(q.i, q.k) ? "strong" : "soft")),
    steps: order(
      pts.map((_, i) => i),
      (hot.length ? hot : pts).map((q) => pts.indexOf(q)),
      pts.map((q) => q.p[0]),
      pts.map((q) => -q.p[1]),
    ),
    read: (j) => said(g, pts[j].i, g.r.y.slice(0, 2), c.strong),
  };
  return end;
}
function jumps(g: Graph, c: Ctx) {
  const v = c.Y[0],
    top = c.rows.reduce((a, b) => (v[b]! > v[a]! ? b : a)),
    low = c.rows.reduce((a, b) => (v[b]! < v[a]! ? b : a)),
    hot = c.rows.filter((i) => c.picked?.[i]),
    w = (c.open[1] - c.open[0]) / 2;
  const out = [
    { name: g.r.flip ? "Largest" : "Highest", at: c.X[top]! - w },
    { name: g.r.flip ? "Smallest" : "Lowest", at: c.X[low]! - w },
  ];
  if (hot.length) out.unshift({ name: "The finding", at: g.r.window ? g.r.window[0] : c.X[hot[0]]! - w });
  return out;
}

/** `calendar`: a stem from zero for each dated row, a row of stems a year, a second measure hanging below. */
export function calendar(s: Scene, g: Graph) {
  const r = g.r,
    xc = g.col(r.x)!,
    X = g.val(r.x!),
    Y = g.val(r.y[0]),
    D = r.y[1] ? g.val(r.y[1]) : null,
    yc = g.col(r.y[0])!,
    dc = g.col(r.y[1]),
    by = g.col(r.by),
    z = tickSize(s);
  const rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (X[i] !== null && Y[i] !== null) rows.push(i);
  rows.sort((a, b) => X[a]! - X[b]!);
  const lo = X[rows[0]]!,
    hi = X[rows[rows.length - 1]]!,
    picked = g.picked(),
    L = g.leads(),
    group = by ? (L && L.length < 2 ? (L[0] ?? null) : L ? by.levels!.length - 1 : (g.group(g.fact(r.mark)?.where) ?? by.levels!.length - 1)) : null;
  const strong = (i: number) => (picked ? picked[i] : by ? by.v![i] === group : false),
    mark = g.fact(r.mark);
  // Years line up under each other, from the month the first one starts in.
  const start = day(lo),
    years = Math.max(1, Math.ceil((hi - lo + 1) / 372)),
    from = (k: number) => (years === 1 ? lo : Date.UTC(start.getUTCFullYear() + k, start.getUTCMonth(), 1) / 864e5),
    span = years === 1 ? hi - lo : 366;
  const top0 = Math.max(...rows.map((i) => Y[i]!)),
    [, max] = nice(0, top0, 4),
    yt = ticks(0, max, 4),
    left = leftRoom(
      s,
      yt.map((t) => ({ ...t, text: unit(t.text, yc.unit === "£" || yc.unit === "%" ? yc.unit : undefined) })),
    ),
    right = s.w - 4;
  const deep = D ? Math.max(...rows.map((i) => D[i] ?? 0)) : 0,
    dmin = 0;
  const high = s.tall ? s.tall * (D ? 0.66 : 0.86) : (s.phone ? 210 : 270) / Math.sqrt(years),
    drop = D ? (s.tall ? s.tall * 0.2 : s.phone ? 48 : 58) : 0;
  const name = nameRows(s, g.title(r.y[0])),
    steps = (r.steps ?? []).map((id) => g.fact(id)).filter((f) => !!f),
    main = mainStep(g, steps);
  let y = nameRoom(s, g.title(r.y[0])) + s.head,
    end = y;
  if (name.length)
    s.write(
      "ground",
      name.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      0,
    );
  // Stems a pixel or two apart are hairlines, or two hundred of them would run together into a block of colour.
  const at = new Map<number, [number, number]>(),
    rad = radius(rows.length, s.look.dot, s.phone),
    gap = (right - left) / Math.max(1, span),
    stem = Math.min(1.7, Math.max(0.2, gap * 0.26));
  const boxes: { x: Scale; y: Scale; top: number; foot: number; from: number; rows: number[] }[] = [];
  for (let k = 0; k < years; k++) {
    const f = from(k),
      next = from(k + 1),
      is = rows.filter((i) => years === 1 || (X[i]! >= f && X[i]! < next)),
      foot = y + high,
      x = scale(f, f + span, left + 5, right - 5),
      v = scale(0, max, foot, y);
    for (const t of yt) {
      s.line("ground", `M${r1(left)} ${r1(v(t.v))}H${r1(right)}`, t.v ? "gx-grid" : "gx-axis");
      s.write(
        "ground",
        [{ text: unit(t.text, yc.unit === "£" || yc.unit === "%" ? yc.unit : undefined), size: z, tone: "muted", tick: true }],
        left - 8,
        v(t.v) - z * 0.62,
        "end",
      );
    }
    if (years > 1)
      s.write(
        "ground",
        [
          {
            text:
              String(day(f).getUTCFullYear()) +
              (day(f + span).getUTCFullYear() > day(f).getUTCFullYear() ? ` to ${day(f + span).getUTCFullYear()}` : ""),
            weight: "b",
          },
        ],
        left + 4,
        y - s.tag * 1.3,
      );
    let soft = "",
      bold = "",
      down = "";
    for (const i of is) {
      const a = x(X[i]!),
        b = v(Y[i]!);
      at.set(i, [a, b]);
      if (strong(i)) bold += `M${r1(a)} ${r1(foot)}V${r1(b)}`;
      else soft += `M${r1(a)} ${r1(foot)}V${r1(b)}`;
      if (D && D[i]) down += `M${r1(a)} ${r1(foot + 4)}v${r1(((D[i]! - dmin) / deep) * drop)}`;
      for (let q = b; q < foot; q += 8) s.room.dot(a, q, strong(i) ? 3 : 1);
    }
    const style = `style="--w:${r1(stem)}px"`;
    s.add("marks", `<path class="gx-stem gx-soft" ${style} d="${soft}"/><path class="gx-stem gx-soft gx-till-finding" ${style} d="${bold}"/>`);
    s.add("finding", `<path class="gx-stem gx-strong" ${style} d="${bold}"/>`);
    if (down) s.add("marks", `<path class="gx-stem gx-quiet" ${style} d="${down}"/>`);
    boxes.push({ x, y: v, top: y, foot, from: f, rows: is });
    y = foot + drop + (k < years - 1 ? 34 : 6);
    if (k === years - 1) {
      const ts =
        years === 1
          ? dateTicks(lo, hi, s.phone ? 5 : 8, "day")
          : dateTicks(f, f + span, s.phone ? 4 : 8, "month").map((t) => ({ v: t.v, text: /^\d/.test(t.text) ? month(0) : t.text }));
      end = footAxis(s, x, ts, foot + drop + 2, left, right, years === 1 ? undated(lo, hi, ts, "day") : "", { gap: 2 });
    }
  }
  const pts = rows.map((i) => at.get(i)!),
    hot = rows.filter(strong),
    bold = rad * 1.25;
  // A joining line goes round a few picked-out marks. Through a hundred of them, one beside the next, it may pass, and words still keep off them all.
  if (hot.length <= 40)
    for (const i of hot) {
      const [a, b] = at.get(i)!;
      s.room.hold({ x: a - bold, y: b - bold, w: 2 * bold, h: 2 * bold }, "mark");
    }
  s.marks(
    "marks",
    "soft",
    rows.filter((i) => !strong(i)).map((i) => at.get(i)!),
    rad,
  );
  s.marks(
    "finding",
    "strong",
    hot.map((i) => at.get(i)!),
    bold,
    { halo: false },
  );
  const B = boxes[0],
    all = { x: left + 2, y: Math.max(1, name.length) * z * 1.24 + 4, w: right - left - 2, h: B.foot - Math.max(1, name.length) * z * 1.24 - 10 };
  if (D && s.words) {
    const t = wrap(
      `${short(g.name(r.y[1]))}, up to ${cell(
        dc!,
        rows.reduce((p, q) => ((D[q] ?? 0) > (D[p] ?? 0) ? q : p)),
      )}`,
      right,
      z,
      "r",
      s.m,
    );
    s.write(
      "ground",
      t.map((text) => ({ text, size: z, tone: "muted" as const })),
      right,
      end + 2,
      "end",
    );
    end += t.length * z * 1.24 + 4;
  }
  if (mark?.kind === "top" && mark.of) {
    const big = [...rows].sort((a, b) => Y[b]! - Y[a]!).slice(0, mark.of);
    for (const i of big) {
      const [a, b] = at.get(i)!;
      s.ring("finding", a, b, bold + 2.8);
      s.room.hold({ x: a - bold - 3, y: b - bold - 3, w: 2 * bold + 6, h: 2 * bold + 6 }, "mark");
    }
  }
  const line = r.guide?.kind === "level" && r.guide.axis === "x" ? g.value(r.guide.at) : undefined,
    nameLine = line ? moment(s, B.x(line.value - 0.5), B.top - s.head, B.foot, r.guide!.name ?? line.text, all) : undefined;
  const label = steps.length ? levels(s, g, steps, B.x, B.y, [lo, hi], all, undefined, main) : null;
  const note = main >= 0 ? null : g.note(),
    noted = g.noted()?.rows.filter((i) => at.has(i)) ?? [],
    one = g.tip(rows, r.y[0]),
    aim = noted.length && noted.length < rows.length ? noted : one !== undefined ? [one] : hot;
  if (note && aim.length) {
    const c = aim.map((i) => at.get(i)!).reduce((a, b) => (b[1] < a[1] ? b : a));
    s.tell(
      (m, small) => s.noteLines(note, m, small),
      s.phone ? 140 : 210,
      { x: c[0], y: c[1], r: bold + 2 },
      { ...all, y: B.top - s.head + 2, h: B.foot - B.top + s.head - 6 },
      { pad: 5, say: noteLine(g, note) },
    );
  }
  nameLine?.();
  label?.();
  s.h = Math.max(s.h, end + 2);
  s.hits = {
    x: pts.map((p) => p[0]),
    y: pts.map((p) => p[1]),
    shade: rows.map((i) => (strong(i) ? "strong" : "soft")),
    steps: rows.map((_, k) => k),
    read: (k) => {
      const i = rows[k];
      return {
        title: cell(yc, i),
        rows: [
          { text: cell(xc, i) },
          ...(D ? [{ shade: "quiet" as Shade, text: `${short(g.name(r.y[1]))} ${cell(dc!, i)}` }] : []),
          ...(by ? [{ shade: (strong(i) ? "strong" : "soft") as Shade, text: cell(by, i) }] : []),
        ],
      };
    },
  };
}
