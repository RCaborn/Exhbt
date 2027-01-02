import { clockText } from "@/lib/graphs/clock";
import { clockOf, isLog, unitOf } from "./marks";
import { footAxis, tickSize } from "../plane";
import { r1 } from "../marks";
import type { Scale, Tick } from "../scale";
import type { Graph, Scene } from "../scene";
import { number, unit as withUnit, wrap } from "../text";
import { under } from "@/lib/graphs/forms/kit";

/**
 * Names along the bottom of a line: "1 kitchen", "6 stairwell (climax)". Each stands under its step, on as many lines as it needs. Where there isn't room for all of
 * them, the ones the finding is about are written first, then the two ends, then every other one that still fits. The rest have a second row, under the first and with a
 * longer mark. Where there are many of them and they don't all fit there either, it holds only those of the finding and the two ends.
 */
export function footNames(s: Scene, x: Scale, ts: Tick[], foot: number, left: number, right: number, name: string, about: readonly string[]): number {
  const z = tickSize(s),
    step = ts.length > 1 ? Math.abs(x(ts[1]!.v) - x(ts[0]!.v)) : right - left,
    // How much of a name can stand centred under its own mark: the first and the last have the edge of the picture beside them.
    room = (t: Tick) => 2 * Math.min(x(t.v), s.w - x(t.v)),
    one = ts.every((t) => s.m(t.text, z, "r") < Math.min(step - 9, room(t)));
  if (!s.words || one) return footAxis(s, x, ts, foot, left, right, name, {});
  const all = ts.map((t, i) => {
      const own = about.includes(t.text),
        word = Math.max(...t.text.split(/\s+/).map((w) => s.m(w, z, "b"))) + 1,
        narrow = wrap(t.text, Math.min(step - 8, Math.max(word, room(t))), z, "r", s.m),
        // A long word in a narrow step: the step takes the width of two, and one of its neighbours goes without a name.
        lines =
          narrow.every((l) => s.m(l, z, "r") <= step - 8) && narrow.length < 4
            ? narrow
            : wrap(t.text, Math.max(step * 1.8, 76), z, own ? "b" : "r", s.m);
      return { t, i, own, lines, w: Math.max(...lines.map((l) => s.m(l, z, own ? "b" : "r"))) };
    }),
    order = [...all].sort(
      (a, b) => Number(b.own) - Number(a.own) || Number(b.i === 0 || b.i === ts.length - 1) - Number(a.i === 0 || a.i === ts.length - 1) || a.i - b.i,
    ),
    line = z * 1.24;
  type Put = { q: (typeof all)[number]; at: number; a: number; b: number };
  const fitted = (list: typeof all): [Put[], typeof all] => {
      const put: Put[] = [],
        rest: typeof all = [];
      for (const q of list) {
        const at = Math.max(q.w / 2, Math.min(s.w - q.w / 2, x(q.t.v))),
          [a, b] = [at - q.w / 2, at + q.w / 2];
        if (put.some((p) => a < p.b + 7 && b > p.a - 7)) rest.push(q);
        else put.push({ q, at, a, b });
      }
      return [put, rest];
    },
    [first, left1] = fitted(order),
    must = left1.filter((q) => q.own || q.i === 0 || q.i === ts.length - 1),
    // Among a few steps every name that fits is written, and among many two full rows would be a page of text.
    [second] = fitted(ts.length > 8 && fitted(left1)[1].length ? must : left1),
    deep1 = Math.max(1, ...first.map((p) => p.q.lines.length)),
    under1 = foot + 13 + deep1 * line + 4,
    deep = second.length ? deep1 + Math.max(...second.map((p) => p.q.lines.length)) : deep1;
  for (const t of ts) {
    // The mark of a name in the second row reaches down to it wherever no name of the first row is in its way.
    const low1 = second.some((p) => p.q.t === t) && !first.some((p) => p.a - 3 < x(t.v) && p.b + 3 > x(t.v));
    s.line("ground", `M${r1(x(t.v))} ${r1(foot + 6)}V${r1(low1 ? under1 - 2 : foot + 11)}`, "gx-tick");
  }
  for (const [k, { q, at }] of [...first.map((p) => [0, p] as const), ...second.map((p) => [1, p] as const)]) {
    s.write(
      "ground",
      q.lines.map((text) => ({
        text,
        size: z,
        tone: q.own ? ("ink" as const) : ("muted" as const),
        ...(q.own ? { weight: "b" as const } : {}),
        tick: true,
      })),
      at,
      k ? under1 : foot + 13,
      "middle",
    );
  }
  const end = foot + 13 + deep * line + (second.length ? 4 : 0);
  if (!name) return end + 2;
  const n = wrap(name, right, z, "r", s.m);
  s.write(
    "ground",
    n.map((text) => ({ text, size: z, tone: "muted" as const })),
    right,
    end + 3,
    "end",
  );
  return end + 3 + n.length * z * 1.24;
}

/** Says where a scale starts that leaves out nought. Heights and gaps look larger there than the numbers are, so it is said in every kind, in view. */
export function cutSaid(
  s: Scene,
  g: Graph,
  e: { lo: number; hi: number },
  ts: readonly Tick[],
  which = "The scale",
  unit: string | undefined = unitOf(g),
): void {
  // The numbers of a scale of money or of percentages have their sign already.
  const bare = (t: string): string => t.replace(/[%£$€]/g, "");
  if (g.col("v")?.type === "date" || !(e.lo > 0 || e.hi < 0) || !s.words || s.tall) return;
  if (e.hi < 0) return under(s, `${which} stops below zero.`);
  const at = e.lo,
    on = ts.find((t) => Math.abs(t.v - at) <= (e.hi - e.lo) * 1e-6),
    // Between two printed numbers it is said to the nearest that a reader can tell apart.
    dp = Math.max(0, -Math.floor(Math.log10((e.hi - e.lo) / 20))),
    as = which === "The upright scale" || which === "The scale" ? clockOf(g) : clockOf(g, true),
    text = withUnit(
      on
        ? bare(on.text)
        : as
          ? clockText(at, as)
          : number(at, Math.min(dp, 6))
              .replace(/(\.\d*?)0+$/, "$1")
              .replace(/\.$/, ""),
      unit,
    );
  under(s, `${which} starts at ${on ? "" : "about "}${text}, not zero.`);
}

/** Says that a scale goes up in multiples, wherever its own name doesn't. */
export function logSaid(s: Scene, g: Graph): void {
  if (!s.words || s.tall) return;
  const up = isLog(g) && !/\blog/i.test(g.name("v")),
    along = isLog(g, true) && !/\blog/i.test(g.name("at"));
  if (up || along)
    under(s, `${up && along ? "Both scales go" : up ? "The upright scale goes" : "The scale along the bottom goes"} up in multiples (a log scale).`);
}
