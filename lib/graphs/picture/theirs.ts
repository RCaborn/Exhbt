import type { Drawn, Part, TheirAxis, Theirs } from "../rings";
import type { PictureAnswer } from "./ask";
import { toPixel, toValue, type Scale } from "./axes";
import type { Whiskers } from "./boxes";
import { dashed, heightAt, traceOf } from "./lines";
import type { Layers } from "./ink";
import { far, type Box, type Picture, type Rgb } from "./pixels";
import type { Reading } from "./measure";
import { squash } from "../num";

/**
 * How the graph on the picture was drawn: its two scales with their ends, where its names stand, its sets in the order they lie in, and which readings a line
 * joins. Everything is measured where the readings were, on a picture that was turned where the bars lie down, and said as the student sees it.
 */
type Seen = { a: PictureAnswer; bottom: Scale; side: Scale; box: Box; lying: boolean };

/**
 * The plot itself. The box the marks were looked for in may reach out to a border round the whole picture: the plot goes no further than most of a step beyond
 * its last number and its last mark, and where all bars stand up from nought it begins there.
 */
function plot(c: Seen, bars: boolean, marks: readonly { x: number; y: number }[]): Box {
  const near = (s: Scale, from: number, to: number, own: readonly number[]): [number, number] => {
      const at = s.ticks.map((t) => t.at).sort((a, b) => a - b),
        step = Math.min(...at.slice(1).map((v, k) => v - at[k]!)),
        all = [...at, ...own];
      return [Math.max(from, Math.min(...all) - 0.6 * step), Math.min(to, Math.max(...all) + 0.6 * step)];
    },
    [l, r] = near(
      c.bottom,
      c.box.l,
      c.box.r,
      marks.map((m) => m.x),
    ),
    [t, b] = near(
      c.side,
      c.box.t,
      c.box.b,
      marks.map((m) => m.y),
    ),
    out = { l, t, r, b },
    zero = c.side.kind === "numbers" ? toPixel(c.side, 0) : NaN;
  if (bars && zero > t && zero < b) {
    if (marks.every((m) => m.y <= zero + 1)) out.b = zero;
    else if (marks.every((m) => m.y >= zero - 1)) out.t = zero;
  }
  return out;
}

const round = (v: number) => Math.round(v * 1e5) / 1e5;
function shell(
  c: Seen,
  bars: boolean,
): Pick<Theirs, "lying" | "wide" | "along" | "up"> & { at: (px: number, py: number) => { x: number; y: number } } {
  const { bottom, side, box, lying } = c,
    w = box.r - box.l,
    h = box.b - box.t,
    kind = (s: Scale): TheirAxis["scale"] => s.kind,
    /** A place on the numbers' axis, at its left or bottom end and at the other one. */
    ends = [toValue(side, lying ? box.t : box.b), toValue(side, lying ? box.b : box.t)] as [number, number],
    named = bottom.kind === "names" || (bars && bottom.kind === "dates");
  return {
    lying,
    wide: round(lying ? h / w : w / h),
    along: named
      ? { scale: "names", ends: [0, 1], names: bottom.ticks.map((t) => ({ name: squash(t.says), at: round((t.at - box.l) / w) })) }
      : // Up the side a scale of numbers starts at the bottom, which is the turned picture's right.
        { scale: kind(bottom), ends: [toValue(bottom, lying ? box.r : box.l), toValue(bottom, lying ? box.l : box.r)] },
    up: { scale: kind(side), ends },
    at: (px, py) => (lying ? { x: round((py - box.t) / h), y: round((px - box.l) / w) } : { x: round((px - box.l) / w), y: round((py - box.t) / h) }),
  };
}

/** Lines, dots and bars. `real` are the sets that hold readings, by their place in the answer. */
export function theirsOf(
  own: Seen & {
    p: Picture;
    ground: Rgb;
    q: Layers;
    real: number[];
    foot?: number;
    fitted: boolean;
    same: boolean;
    ways?: Map<number, { x: number; y: number }[]>;
  },
  readings: readonly Reading[],
  cols: Theirs["cols"],
  missing: string[],
): Theirs | undefined {
  const bars = own.a.kind.includes("bars") || own.a.kind === "histogram",
    c = {
      ...own,
      box: plot(
        own,
        bars,
        readings.flatMap((r) => [r.py, r.lowAt, r.highAt].flatMap((y) => (y === undefined ? [] : [{ x: r.px, y }]))),
      ),
    },
    { a, q, real } = c,
    { at, ...base } = shell(c, bars && a.kind !== "histogram"),
    hist = readings.some((r) => / to /.test(r.x)) && bars && base.along.scale !== "names",
    places: Theirs["places"] = [],
    joins: Theirs["joins"] = [],
    put = (row: number, part: Part, px: number, py: number) => places.push({ row, part, ...at(px, py) });
  readings.forEach((r, row) => {
    put(row, "v", r.px, r.py);
    if (cols.includes("err") || cols.includes("low")) {
      if (r.lowAt !== undefined) put(row, "lo", r.px, r.lowAt);
      if (r.highAt !== undefined) put(row, "hi", r.px, r.highAt);
    }
  });
  // Some programs rule their lines between the names, and a name is then found beside its bars. It stands under the middle of them.
  if (base.along.names && bars) {
    const mid = base.along.names.map((n) => {
        const xs = readings
          .filter((r) => squash(r.x) === n.name)
          .map((r) => at(r.px, r.py))
          .map((p) => (c.lying ? p.y : p.x));
        return xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 - n.at : 0;
      }),
      gap = base.along.names.length > 1 ? Math.abs(base.along.names[1]!.at - base.along.names[0]!.at) : 1,
      all = readings.length === real.length * base.along.names.length;
    if (all && mid.every((d) => Math.abs(d) > 0.2 * gap && Math.sign(d) === Math.sign(mid[0]!)) && Math.max(...mid) - Math.min(...mid) < 0.15 * gap)
      base.along.names.forEach((n, i) => (n.at = round(n.at + mid[i]!)));
  }
  /* The order the sets lie in: from the axis up in a pile, from the left in a group, and otherwise as the picture's own key has them. */
  const spot = (k: number, of: (r: Reading) => number) => {
      const own = readings.filter((r) => r.set === k),
        shared = own.filter((r) => real.every((o) => readings.some((p) => p.set === o && p.x === r.x))),
        some = shared.length ? shared : own;
      return some.reduce((s, r) => s + of(r), 0) / Math.max(1, some.length);
    },
    order =
      a.kind === "stacked bars"
        ? [...real].sort((m, n) => (spot(n, (r) => r.py) - spot(m, (r) => r.py)) * (c.side.b < 0 ? 1 : -1))
        : bars
          ? [...real].sort((m, n) => spot(m, (r) => r.px) - spot(n, (r) => r.px))
          : real;
  const sets = order.map((k) => {
    const rows = readings.flatMap((r, i) => (r.set === k ? [i] : [])),
      said = a.sets[k]!.drawn,
      before = joins.length,
      drawn: Drawn = hist
        ? "bins"
        : a.kind === "stacked bars"
          ? "pieces"
          : bars
            ? "bars"
            : a.kind === "lines"
              ? said === "line"
                ? "line"
                : "line with marks"
              : "dots";
    if (a.kind === "lines") {
      rows.sort((m, n) => readings[m]!.px - readings[n]!.px);
      const runs = joined(q, k + 1);
      for (let i = 1; i < rows.length; i++) if (runs(readings[rows[i - 1]!]!, readings[rows[i]!]!)) joins.push([rows[i - 1]!, rows[i]!]);
    }
    const way = c.ways?.get(k),
      by = way ? Math.max(1, Math.ceil(way.length / 150)) : 1,
      path = way
        ?.filter((_, i) => i % by === 0 || i === way.length - 1)
        .map((p) => at(p.x, p.y))
        .map((p): [number, number] => [p.x, p.y]);
    return {
      name: real.length > 1 ? squash(a.sets[k]!.name) : "",
      drawn,
      rows,
      ...(a.kind === "lines" && broken(q, k + 1) ? { dash: "broken" } : {}),
      ...(path && path.length > 2 && joins.length - before === rows.length - 1 ? { path } : {}),
    };
  });
  const guides: NonNullable<Theirs["guides"]> = [];
  if (c.fitted) {
    const fit = fittedLine(c, readings);
    if (fit && banded(c, fit)) missing.push("a shaded band");
    const own = c.same ? -1 : a.sets.findIndex((s) => s.drawn === "fitted line");
    if (fit)
      guides.push({
        ...(own >= 0 && broken(q, own + 1) ? { dash: "broken" } : {}),
        pts: fit.map(([x, y]) => at(x, y)).map((p): [number, number] => [p.x, p.y]),
      });
    else missing.push("a fitted line");
  }
  return {
    ...base,
    cols,
    titles: titlesOf(a),
    sets,
    joins,
    ...(bars && c.foot !== undefined ? { base: Number(toValue(c.side, c.foot).toPrecision(3)) } : bars ? { base: 0 } : {}),
    ...(guides.length ? { guides } : {}),
    ...(missing.length ? { missing } : {}),
    places,
  };
}

/** Whether a set's line is broken into dashes. */
const broken = (q: Layers, set: number): boolean => {
  const t = traceOf(q, set);
  return !!t && dashed(q, t);
};
/** The words along the two scales as they were written, with the % that the numbers carry where the words don't. */
function titlesOf(a: PictureAnswer): NonNullable<Theirs["titles"]> {
  const own = (x: PictureAnswer["side"]): string => {
    const t = squash(x.title),
      per = x.type === "numbers" && x.ticks.length > 1 && x.ticks.every((q) => /\d\s*%$/.test(q.says.trim())) && !/%|per ?cent/i.test(t);
    return per ? (t ? `${t} (%)` : "%") : t;
  };
  return { along: own(a.bottom), up: own(a.side) };
}

/** Whether a set's own ink runs from one reading to the next. A dash is short, and where another line hides this one there is ink of its own. */
function joined(q: Layers, set: number): (a: Reading, b: Reading) => boolean {
  const t = traceOf(q, set);
  return (a, b) => {
    const from = Math.round(a.px) + 2,
      to = Math.round(b.px) - 2;
    if (!t || to - from < 6) return true;
    let run = 0,
      most = 0;
    for (let x = from; x <= to; x++) {
      const y = a.py + ((b.py - a.py) * (x - a.px)) / (b.px - a.px),
        seen =
          !Number.isNaN(t.y[x - t.from] ?? NaN) ||
          Array.from({ length: 9 }, (_, k) => Math.round(y) - 4 + k).some((Y) => Y >= 0 && Y < q.h && !!q.who[Y * q.w + x]);
      run = seen ? 0 : run + 1;
      most = Math.max(most, run);
    }
    return most <= Math.max(14, 0.4 * (to - from));
  };
}

/** Whether the ground on both sides of a fitted line is tinted along most of it. */
function banded(c: { p: Picture; ground: Rgb }, fit: readonly [number, number][]): boolean {
  let tinted = 0;
  const [a, b] = [fit[0]!, fit.at(-1)!],
    high = (x: number): number => {
      const k = Math.max(
          1,
          fit.findIndex((p) => p[0] >= x),
        ),
        [p, q] = [fit[k - 1]!, fit[k]!];
      return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0] || 1);
    };
  for (let i = 0; i < 40; i++) {
    const x = a[0] + ((b[0] - a[0]) * (i + 0.5)) / 40,
      y = high(x);
    if ([-7, -6, 6, 7].every((d) => far(c.p.at(Math.round(x), Math.round(y + d)), c.ground) > 9)) tinted++;
  }
  return tinted > 22;
}

/** The line fitted through dots, from end to end: followed where it has an ink of its own, and otherwise the straight line of least squares, where the picture has ink all along it. */
function fittedLine(c: Seen & { q: Layers; same: boolean; real: number[] }, readings: readonly Reading[]): [number, number][] | null {
  const { a, q } = c,
    fits = a.sets.map((s, i) => ({ s, i })).filter((f) => f.s.drawn === "fitted line");
  if (fits.length !== 1) return null;
  if (!c.same) {
    const t = traceOf(q, fits[0]!.i + 1);
    if (t) {
      const xs = [...t.y].flatMap((y, k) => (Number.isNaN(y) ? [] : [t.from + k])),
        out: [number, number][] = [];
      for (let k = 0; k <= 16; k++) {
        const x = xs[Math.round((k * (xs.length - 1)) / 16)]!,
          y = heightAt(t, x + 0.5, q.w * 0.1);
        if (y !== null) out.push([x + 0.5, y]);
      }
      if (out.length > 8 && out.at(-1)![0] - out[0]![0] > 0.3 * (c.box.r - c.box.l)) return out;
    }
  }
  const n = readings.length,
    mx = readings.reduce((s, r) => s + r.px, 0) / n,
    my = readings.reduce((s, r) => s + r.py, 0) / n,
    k = readings.reduce((s, r) => s + (r.px - mx) * (r.py - my), 0) / (readings.reduce((s, r) => s + (r.px - mx) ** 2, 0) || 1),
    y = (x: number) => my + k * (x - mx),
    on = (x: number) => [-3, -2, -1, 0, 1, 2, 3].some((d) => !!q.who[Math.round(y(x) + d) * q.w + Math.round(x)]);
  let [l, r] = [Math.min(...readings.map((p) => p.px)), Math.max(...readings.map((p) => p.px))];
  if (r - l < 30) return null;
  let has = 0;
  for (let i = 0; i < 80; i++) if (on(l + ((r - l) * (i + 0.5)) / 80)) has++;
  if (has < 66) return null;
  while (l > c.box.l + 3 && on(l - 2)) l -= 2;
  while (r < c.box.r - 3 && on(r + 2)) r += 2;
  return [
    [l, y(l)],
    [r, y(r)],
  ];
}

/** Box plots, their loose dots among them. */
export function theirBoxes(own: Seen, boxes: readonly (Whiskers & { name: string })[]): Theirs {
  const c = {
      ...own,
      box: plot(
        own,
        false,
        boxes.flatMap((b) => [b.low, b.high, ...b.loose.map((d) => d.y)].map((y) => ({ x: b.x, y }))),
      ),
    },
    { at, ...base } = shell(c, true),
    places: Theirs["places"] = [];
  boxes.forEach((b, row) => {
    [b.low, b.q1, b.middle, b.q3, b.high].forEach((v, k) => places.push({ row, part: `b${k}` as Part, ...at(b.x, v) }));
  });
  const loose = boxes.flatMap((b, row) => b.loose.map((d) => ({ row, ...at(b.x, d.y) })));
  return {
    ...base,
    cols: ["at", "b0", "b1", "b2", "b3", "b4"],
    titles: titlesOf(own.a),
    sets: [{ name: "", drawn: "boxes", rows: boxes.map((_, i) => i) }],
    joins: [],
    ...(loose.length ? { loose } : {}),
    ...(boxes.some((b) => b.crowded) ? { missing: ["loose dots that lie on top of each other"] } : {}),
    places,
  };
}
