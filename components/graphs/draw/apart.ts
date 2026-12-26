import { EDGE, noteLine, under } from "./kit";
import { r1, radius } from "./marks";
import { footAxis, leftAxis, leftRoom, nameRows, tickSize } from "./plane";
import { dateTicks, median, nice, scale, startsAt, ticks, undated } from "./scale";
import { LEAD, type Graph, type Scene } from "./scene";
import { conditions } from "./slice";
import { cell, dateShow, number, own, unit, wrap } from "./text";

/** Two measures in units of their own along one run: one stands over the other, each with its own scale, and what runs along the bottom is said once. */
export const twoUnits = (g: Graph): boolean =>
  g.r.form === "time" && !g.r.small && !g.r.by && g.r.y.length === 2 && (g.col(g.r.y[0])?.unit ?? "") !== (g.col(g.r.y[1])?.unit ?? "");
/** A step a clock would make: 15 minutes, half an hour, an hour. Seconds past ten minutes are said in minutes, and minutes past five hours in hours. */
const LONGER: Record<string, [number, string, number]> = { s: [60, "min", 600], min: [60, "h", 300] };
/** How long a stretch may be that one point of the line stands for. */
const WIDTHS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const clockSteps = (hi: number) => [1, 2, 5, 10, 15, 30, 60, 120].find((q) => hi / q <= 7) ?? 240;

export function apart(s: Scene, g: Graph): void {
  const r = g.r,
    xc = g.col(r.x)!,
    X = g.val(r.x!),
    ys = r.y.slice(0, 2),
    Y = ys.map((n) => g.val(n)),
    z = tickSize(s),
    line = s.tag * LEAD,
    all = Array.from({ length: g.n }, (_, i) => i)
      .filter((i) => X[i] !== null)
      .sort((a, b) => X[a]! - X[b]!),
    show = xc.type === "date" ? dateShow(xc.v!) : null,
    lo = X[all[0]!]!,
    end0 = X[all.at(-1)!]!,
    long = LONGER[xc.unit ?? ""],
    to = long && end0 - lo >= long[2] ? long : null,
    by2 = to ? clockSteps((end0 - lo) / to[0]) : 0,
    whole = to ? Math.ceil(end0 / to[0] / by2) * by2 * to[0] : 0,
    /* A ride logged to 89 min 55 s ends at the mark for 90. */ hi = to && whole - end0 < (end0 - lo) * 0.02 ? whole : end0;
  const steps = (r.steps ?? []).flatMap((id) => {
    const f = g.fact(id),
      cs =
        f &&
        conditions(
          f.where,
          g.data.cols.map((c) => c.name),
        ),
      a = cs?.find((c) => c.op === ">="),
      b = cs?.find((c) => c.op === "<="),
      k = f ? ys.indexOf(f.cols[0]!) : -1;
    return f && a && b && k >= 0 ? [{ f, k, a: Number(a.value), b: Number(b.value), name: own(r.names, id) ?? "" }] : [];
  });
  const spans = steps.filter((q, i) => steps.findIndex((p) => p.a === q.a && p.b === q.b) === i),
    inSpan = (v: number) => spans.some((q) => v >= q.a - 1e-9 && v <= q.b + 1e-9);

  /* A low tile has room for two or three numbers on each scale. */ const few = !s.tall || s.tall >= 340 ? 4 : s.words && s.tall < 260 ? 2 : 3;
  const ends = Y.map((V, k) => {
      const v = all.flatMap((i) => (V[i] === null ? [] : [V[i]!])),
        l = Math.min(...v),
        h = Math.max(...v);
      const from = l > 0 && l < (g.col(ys[k])!.unit === "%" ? h * 0.2 : h * 0.35) ? 0 : l,
        [a, b] = nice(from, h, few),
        t = ticks(a, b, few),
        step = t.length > 1 ? t[1]!.v - t[0]!.v : 0;
      /* Each scale starts and ends on a printed number. */ return step > 0
        ? ([Math.floor(from / step + 1e-6) * step, Math.ceil(h / step - 1e-6) * step] as [number, number])
        : ([a, b] as [number, number]);
    }),
    yt = ends.map(([a, b]) => ticks(a, b, few)),
    left = Math.max(...yt.map((t) => leftRoom(s, t))),
    right = s.w - (s.phone ? 6 : 10),
    x = scale(lo, hi, left + 6, right - 4);
  // Over both stand the stretches the write-up compares, each named once.
  const named = s.words
      ? spans.map((q) => {
          const mid = (x(q.a) + x(q.b)) / 2,
            l = wrap(
              q.name,
              Math.max(
                Math.min(s.phone ? 134 : 160, ...spans.filter((p) => p !== q).map((p) => Math.abs(x(p.a) + x(p.b) - x(q.a) - x(q.b)) / 2 - 10)),
                x(q.b) - x(q.a),
              ),
              s.tag,
              "b",
              s.m,
            ),
            w = Math.max(...l.map((t) => s.m(t, s.tag, "b")));
          return { q, l, at: Math.max(left + w / 2, Math.min(s.w - EDGE - w / 2, mid)) };
        })
      : [],
    head = s.words ? Math.max(0, ...named.map((n) => n.l.length)) * line : 0,
    titles = ys.map((n) => nameRows(s, g.title(n)));
  const room = titles.map((t) => (s.words ? t.length * z * LEAD + 12 : 4)),
    foots = s.words ? (s.tall ? 60 : 44) : 6,
    high = s.tall ? Math.max(24, (s.tall - head - room[0]! - room[1]! - foots - 14) / 2) : s.phone ? 128 : 150,
    tops = [head + (head ? 10 : 0) + room[0]!, 0];
  tops[1] = tops[0]! + high + (s.words ? 18 : 10) + room[1]!;
  const y = ends.map(([a, b], k) => scale(a, b, tops[k]! + high, tops[k]!)),
    foot = tops[1]! + high;

  // A long run is a cloud of fine dots, and the middle reading of each short stretch is joined to the next. A short one joins its own readings.
  const many = all.length > 200,
    wide = many
      ? (WIDTHS.map((w) => w * 10 ** Math.max(0, Math.floor(Math.log10((hi - lo) / 6000)))).find((w) => (hi - lo) / w <= (s.phone ? 40 : 70)) ??
        (hi - lo) / 50)
      : 0,
    bins = many ? Math.ceil((hi - lo) / wide) : 0,
    rad = Math.min(many ? 1.5 : 2.6, radius(all.length, s.look.dot, s.phone));
  const size1 = s.phone ? 17 : 20,
    w0 = (q: (typeof steps)[number]) => (s.words ? s.m(q.f.say ?? q.f.text, size1, "f") : 0),
    boxes: number[][] = [],
    reach = [0, 1].map(() => [] as [number, number][]);
  ys.forEach((n, k) => {
    leftAxis(s, y[k]!, yt[k]!, left, right, "", 0, { grid: true });
    if (s.words)
      s.write(
        "ground",
        titles[k]!.map((text) => ({ text, size: z, tone: "muted" as const })),
        0,
        tops[k]! - room[k]!,
        "start",
        { halo: true },
      );
    if (ends[k]![0] > 0)
      s.said.push(
        startsAt(ends[k]![0], yt[k]!, (t) => unit(t, g.col(n)!.unit)).replace(
          /^The (?:upright )?scale/,
          `The scale for ${g
            .name(n)
            .replace(/,.*$/, "")
            .replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`,
        ),
      );
    const V = Y[k]!,
      on = all.filter((i) => V[i] !== null),
      pt = (i: number): [number, number] => [x(X[i]!), y[k]!(V[i]!)];
    reach[k] = on.map(pt);
    s.marks("marks", "soft", on.filter((i) => !inSpan(X[i]!)).map(pt), rad);
    s.marks(spans.length ? "groups>marks" : "marks", spans.length ? "strong" : "soft", on.filter((i) => inSpan(X[i]!)).map(pt), rad);
    const join: [number, number][] = many
      ? Array.from({ length: bins }, (_, b) => {
          const a = lo + wide * b,
            e = Math.min(hi, a + wide),
            is = on.filter((i) => X[i]! >= a && (X[i]! < e || b === bins - 1));
          return is.length ? [[x((a + e) / 2), y[k]!(median(is.map((i) => V[i]!)))] as [number, number]] : [];
        }).flat()
      : on.map(pt);
    // The run is dark where the finding is, and all of it where no stretch is picked out.
    s.line("groups>groups", `M${join.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}`, `gx-run ${spans.length ? "gx-s-soft" : "gx-s-strong"}`);
    if (!many)
      for (const q of spans) {
        const l = on.filter((i) => X[i]! >= q.a - 1e-9 && X[i]! <= q.b + 1e-9).map(pt);
        if (l.length > 1) s.line("groups>groups", `M${l.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}`, "gx-run gx-s-strong");
      }
    for (const q of steps.filter((q) => q.k === k)) {
      const a = x(q.a),
        b = x(q.b),
        v = y[k]!(q.f.value),
        low = q.f.kind === "min",
        mean1 = q.f.kind === "mean",
        size = size1,
        out = Math.max(6, (w0(q) - (b - a)) / 2 + 2),
        near = reach[k]!.filter(([p]) => p >= a - out && p <= b + out)
          .map((p) => p[1])
          .concat(
            join.filter(([p]) => p >= a - out && p <= b + out).map((p) => p[1]),
            v,
          ),
        word = mean1 ? (steps.find((p) => p.f.kind === "mean") === q ? "average" : "") : low ? "lowest" : "highest",
        w = s.words ? s.m(q.f.say ?? q.f.text, size, "f") : 0,
        px = mean1 ? undefined : on.find((i) => inSpan(X[i]!) && Math.abs(V[i]! - q.f.value) < 1e-9);
      if (mean1) s.line("finding>finding", `M${r1(a)} ${r1(v)}H${r1(b)}`, "gx-run gx-s-strong gx-span");
      else if (px !== undefined) s.marks("finding", "strong", [pt(px)], rad * 1.7, { halo: true });
      if (!s.words) continue;
      const wide = w + (word ? 5 + s.m(word, z, "r") : 0),
        tall = size * LEAD,
        sorted = [...near].sort((c, d) => c - d),
        over = sorted[0]!,
        under1 = sorted.at(-1)!,
        /* One stray reading doesn't push the number away from the rest. */ close = sorted[sorted.length > 40 ? 1 : 0]!,
        at = Math.max(tops[k]!, Math.min(tops[k]! + high - tall, (px !== undefined ? pt(px)[1] : v) - size * 0.62)),
        mid = Math.max(left + 2, Math.min(right - wide, (a + b) / 2 - wide / 2));
      // Beside its own mark where the stretch is narrower than the words and nothing lies there, or over the readings it sums up.
      const free = ([lx, ty]: number[]) =>
        lx! >= left &&
        lx! + wide <= right &&
        ty! >= tops[k]! - 6 &&
        ty! + tall <= tops[k]! + high &&
        !reach[k]!.some(([c, d]) => c > lx! - 4 && c < lx! + wide + 4 && d > ty! - 1 && d < ty! + tall + 1) &&
        !boxes.some((o) => o[0] < lx! + wide + 6 && lx! < o[2] + 6 && o[1] < ty! + tall && ty! < o[3]);
      const spots = [
          ...(b - a < wide + 8
            ? [
                [b + 9, at],
                [a - 9 - wide, at],
              ]
            : []),
          [mid, close - tall - 3],
          [mid, over - tall - 3],
          [mid, under1 + 3],
        ],
        clear = spots.find(free);
      if (!clear && s.tall) continue;
      const [lx, ty] = (clear ?? [mid, Math.max(tops[k]! - 6, over - tall - 3)]) as [number, number];
      boxes.push([lx, ty, lx + wide, ty + tall]);
      s.write("finding", [{ text: q.f.say ?? q.f.text, size, weight: "f" }], lx, ty, "start", { halo: true });
      if (word) s.write("finding", [{ text: word, size: z }], lx + w + 5, ty + (size - z) * 0.95, "start", { halo: true });
    }
  });
  // A dashed line breaks where a number wider than its stretch lies across it.
  for (const q of spans)
    for (const v of [q.a, q.b])
      for (const t of tops) {
        const c = x(v);
        let from = t;
        for (const [, a, , b] of boxes.filter((o) => c > o[0]! - 3 && c < o[2]! + 3 && o[3]! > t && o[1]! < t + high).sort((p, q) => p[1]! - q[1]!)) {
          if (a! - 1 > from) s.line("guides", `M${r1(c)} ${r1(from)}V${r1(a! - 1)}`, "gx-gap");
          from = b! + 1;
        }
        if (from < t + high) s.line("guides", `M${r1(c)} ${r1(from)}V${r1(t + high)}`, "gx-gap");
      }
  for (const n of named)
    s.write(
      "groups>guides",
      n.l.map((text) => ({ text, weight: "b" as const })),
      n.at,
      head - n.l.length * line,
      "middle",
      { halo: true },
    );
  if (many) {
    const n = xc.unit === "s" && wide >= 60 ? wide / 60 : wide,
      u =
        xc.unit === "s"
          ? wide >= 60
            ? "minutes"
            : "seconds"
          : xc.unit === "min"
            ? "minutes"
            : xc.unit === "h"
              ? "hours"
              : xc.type === "date"
                ? "days"
                : (xc.unit ?? "");
    s.said.push(`Each line joins the middle reading of every ${n === 1 && /s$/.test(u) ? u.slice(0, -1) : `${number(n)}${u ? ` ${u}` : " steps"}`}`);
  }
  const ts = to
    ? Array.from({ length: Math.floor(hi / to[0] / by2) + 1 }, (_, j) => ({ v: j * by2 * to[0], text: number(j * by2) })).filter(
        (t) => t.v >= lo && t.v <= hi,
      )
    : show
      ? dateTicks(lo, hi, s.phone ? 5 : 8, show)
      : ticks(lo, hi, s.phone ? 5 : 8).filter((t) => t.v >= lo - 1e-9 && t.v <= hi + 1e-9);
  const end = footAxis(
    s,
    x,
    ts,
    foot,
    left,
    right,
    show ? undated(lo, hi, ts, show) : to ? `${g.name(r.x!).replace(/,.*$/, "")}, ${to[1]}` : g.title(r.x!),
  );
  s.h = Math.max(s.h, end + 2);
  const note = s.words ? g.note() : null;
  if (note && r.note) under(s, noteLine(g, note));
  const is = all.filter((i) => Y.some((V) => V[i] !== null));
  s.hits = {
    x: is.map((i) => x(X[i]!)),
    y: is.map((i) => (Y[0]![i] !== null ? y[0]!(Y[0]![i]!) : y[1]!(Y[1]![i]!))),
    shade: is.map((i) => (inSpan(X[i]!) ? "strong" : "soft")),
    steps: is.map((_, k) => k),
    read: (k) => {
      const i = is[k]!,
        v = X[i]!;
      return {
        title: to ? `${Math.floor(v / to[0])} ${to[1]}${v % to[0] ? ` ${number(Math.round(v % to[0]))} ${xc.unit}` : ""}` : cell(xc, i),
        rows: ys.map((n) => ({ text: `${g.name(n).replace(/,.*$/, "")} ${cell(g.col(n)!, i)}` })),
      };
    },
  };
}
