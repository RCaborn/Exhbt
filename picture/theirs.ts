import type { Drawn, Part, TheirAxis, Theirs } from "../rings";
import type { PictureAnswer } from "./ask";
import { toValue, type Scale } from "./axes";
import type { Whiskers } from "./boxes";
import { heightAt, traceOf } from "./lines";
import type { Layers } from "./ink";
import type { Box } from "./pixels";
import type { Reading } from "./measure";
import { squash } from "../num";

/**
 * How the graph on the picture was drawn: its two scales with their ends, where its names stand, its sets in the order they lie in, and which readings a line
 * joins. Everything is measured where the readings were, on a picture that was turned where the bars lie down, and said as the student sees it.
 */
type Seen = { a: PictureAnswer; bottom: Scale; side: Scale; box: Box; lying: boolean };

const round = (v: number) => Math.round(v * 1e5) / 1e5;
function shell(c: Seen, bars: boolean): Pick<Theirs, "lying" | "wide" | "along" | "up"> & { at: (px: number, py: number) => { x: number; y: number } } {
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
  c: Seen & { q: Layers; real: number[]; foot?: number; fitted: boolean; same: boolean },
  readings: readonly Reading[],
  cols: Theirs["cols"],
  missing: string[],
): Theirs | undefined {
  const { a, q, real } = c,
    bars = a.kind.includes("bars") || a.kind === "histogram",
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
    return { name: real.length > 1 ? squash(a.sets[k]!.name) : "", drawn, rows };
  });
  const guides: NonNullable<Theirs["guides"]> = [];
  if (c.fitted) {
    const fit = fittedLine(c, readings);
    if (fit) guides.push({ pts: fit.map(([x, y]) => at(x, y)).map((p): [number, number] => [p.x, p.y]) });
    else missing.push("a fitted line");
  }
  return {
    ...base,
    cols,
    sets,
    joins,
    ...(bars && c.foot !== undefined ? { base: Number(toValue(c.side, c.foot).toPrecision(3)) } : bars ? { base: 0 } : {}),
    ...(guides.length ? { guides } : {}),
    ...(missing.length ? { missing } : {}),
    places,
  };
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
        seen = !Number.isNaN(t.y[x - t.from] ?? NaN) || Array.from({ length: 9 }, (_, k) => Math.round(y) - 4 + k).some((Y) => Y >= 0 && Y < q.h && !!q.who[Y * q.w + x]);
      run = seen ? 0 : run + 1;
      most = Math.max(most, run);
    }
    return most <= Math.max(14, 0.4 * (to - from));
  };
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
export function theirBoxes(c: Seen, boxes: readonly (Whiskers & { name: string })[]): Theirs {
  const { at, ...base } = shell(c, true),
    places: Theirs["places"] = [];
  boxes.forEach((b, row) => {
    [b.low, b.q1, b.middle, b.q3, b.high].forEach((v, k) => places.push({ row, part: `b${k}` as Part, ...at(b.x, v) }));
  });
  const loose = boxes.flatMap((b, row) => b.loose.map((d) => ({ row, ...at(b.x, d.y) })));
  return {
    ...base,
    cols: ["at", "b0", "b1", "b2", "b3", "b4"],
    sets: [{ name: "", drawn: "boxes", rows: boxes.map((_, i) => i) }],
    joins: [],
    ...(loose.length ? { loose } : {}),
    ...(boxes.some((b) => b.crowded) ? { missing: ["loose dots that lie on top of each other"] } : {}),
    places,
  };
}
