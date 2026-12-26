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
 * them, the ones the finding is about are written first, then the two ends, then every other one that still fits.
 */
export function footNames(s: Scene, x: Scale, ts: Tick[], foot: number, left: number, right: number, name: string, about: readonly string[]): number {
  const z = tickSize(s),
    step = ts.length > 1 ? Math.abs(x(ts[1]!.v) - x(ts[0]!.v)) : right - left,
    one = ts.every((t) => s.m(t.text, z, "r") < step - 9);
  if (!s.words || one) return footAxis(s, x, ts, foot, left, right, name, {});
  const all = ts.map((t, i) => {
      const own = about.includes(t.text),
        narrow = wrap(t.text, step - 8, z, "r", s.m),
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
    put: [number, number][] = [];
  let deep = 1;
  for (const t of ts) s.line("ground", `M${r1(x(t.v))} ${r1(foot + 6)}v5`, "gx-tick");
  for (const q of order) {
    const at = Math.max(q.w / 2, Math.min(s.w - q.w / 2, x(q.t.v))),
      a = at - q.w / 2,
      b = at + q.w / 2;
    if (put.some(([c, d]) => a < d + 7 && b > c - 7)) continue;
    put.push([a, b]);
    deep = Math.max(deep, q.lines.length);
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
      foot + 13,
      "middle",
    );
  }
  const end = foot + 13 + deep * z * 1.24;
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
