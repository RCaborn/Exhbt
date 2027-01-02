import type { Shape } from "@/lib/graphs/limits";
import { paintOf, r1, shapePath } from "../marks";
import type { Layer, Scene } from "../scene";
import { tangles, type Bar, type Spot } from "@/lib/graphs/tangled";

/**
 * How each line is painted, so that lines that cross can be followed from end to end: in one of the drawing's shades, solid or broken in a way of its own, with
 * its own sign at its marks where it has marks. Where the student's own lines differ in their dashes, those dashes say something ("dashed is predicted"), and then
 * only their broken lines are broken in ours.
 */
export type LineLook = { tone: "soft" | "strong" | "quiet" | "ink"; dash: "" | "long" | "dots" | "mixed" | "short" | "far" | "twice"; sign: Shape };
/** The dashes in pixels. */
export const DASHES: Record<LineLook["dash"], string> = {
  "": "",
  long: "9 6",
  dots: "0.1 5",
  mixed: "13 5 2 5",
  short: "4.5 3.5",
  far: "18 6",
  twice: "10 4 2 4 2 4",
};
const SIGNS: Shape[] = ["disc", "ring", "tri", "square", "cross", "diamond", "saltire", "tridown"];
type Paint = Pick<LineLook, "tone" | "dash">;
/** In the order they are given out: the first few differ most. */
const FREE: Paint[] = [
    { tone: "soft", dash: "" },
    { tone: "strong", dash: "" },
    { tone: "ink", dash: "long" },
    { tone: "quiet", dash: "" },
    { tone: "strong", dash: "dots" },
    { tone: "soft", dash: "long" },
    { tone: "ink", dash: "mixed" },
    { tone: "quiet", dash: "short" },
    { tone: "soft", dash: "dots" },
    { tone: "strong", dash: "mixed" },
    { tone: "ink", dash: "short" },
    { tone: "quiet", dash: "mixed" },
    { tone: "ink", dash: "dots" },
  ],
  TONES = ["soft", "strong", "quiet", "ink"] as const,
  BROKEN = ["long", "dots", "mixed", "short", "far", "twice"] as const;

/** `lines` come in their order, each with its stretches as places on the plot. `apart` asks for a look of its own for every line, as a key needs. */
export function lineLooks(
  lines: readonly { runs: readonly (readonly Spot[])[]; bars?: readonly Bar[]; dash?: string; dark: boolean; marked: boolean }[],
  apart = false,
): LineLook[] {
  const pairs = tangles(
      lines.map((l) => l.runs),
      lines.map((l) => l.bars),
    ),
    own = [...new Set(lines.flatMap((l) => (l.dash ? [l.dash] : [])))],
    dashOf = (l: { dash?: string }): LineLook["dash"] => (l.dash ? BROKEN[Math.min(own.indexOf(l.dash), BROKEN.length - 1)]! : ""),
    plain = (l: (typeof lines)[number]): LineLook => ({ tone: l.dark ? "strong" : "soft", dash: dashOf(l), sign: "disc" }),
    out = lines.map(plain),
    same = (a: Paint, b: Paint) => a.tone === b.tone && a.dash === b.dash,
    clash = apart ? out.some((a, i) => out.some((b, j) => j > i && same(a, b))) : pairs.some(([a, b]) => same(out[a]!, out[b]!));
  if (!clash) return out;
  const all = apart ? [...lines.keys()] : [...new Set(pairs.flat())].sort((a, b) => a - b),
    taken: Paint[] = [],
    // Where every line is dark none of them stands out.
    anyDark = lines.some((l) => l.dark) && !lines.every((l) => l.dark),
    isDark = (l: { dark: boolean }) => anyDark && l.dark;
  // The dark ones choose first, and stay in the dark shade.
  for (const i of [...all].sort((a, b) => Number(isDark(lines[b]!)) - Number(isDark(lines[a]!)) || a - b)) {
    const l = lines[i]!,
      choice: Paint[] = own.length
        ? (isDark(l) ? (["strong", "ink"] as const) : TONES.filter((t) => t !== "strong" || !anyDark)).map((tone) => ({ tone, dash: dashOf(l) }))
        : isDark(l)
          ? (["", ...BROKEN] as const).map((dash) => ({ tone: "strong", dash }))
          : FREE.filter((q) => !anyDark || !same(q, FREE[1]!)),
      got = choice.find((q) => !taken.some((t) => same(t, q))) ?? choice[0]!;
    taken.push(got);
    out[i] = { ...got, sign: l.marked ? SIGNS[all.indexOf(i) % SIGNS.length]! : "disc" };
  }
  return out;
}

/** A line in its own shade and with its own dashes. */
export function stroked(q: Pick<LineLook, "tone" | "dash">, w: number, d: string): string {
  const dots = q.dash === "dots";
  return `<path class="gx-l gx-fine gx-s-${q.tone}" style="--w:${dots ? w + 0.8 : w}px;stroke-linecap:${q.dash && !dots ? "butt" : "round"}${q.dash ? `;stroke-dasharray:${DASHES[q.dash]}` : ""}" d="${d}"/>`;
}
/** A mark of one shape in one of the two shades, whatever shape the theme gives them. */
export function stamped(s: Scene, layer: Layer, tone: LineLook["tone"], shape: Shape, pts: [number, number][], r: number): void {
  if (!pts.length) return;
  const paint = paintOf(shape),
    d = shapePath(shape, pts, r),
    w = paint === "dot" || paint === "block" || paint === "ring" ? 2 * r : paint === "line" ? Math.max(1.3, r * 0.62) : 0,
    cap = paint === "block" ? "gx-block" : "gx-dot";
  s.add(
    layer,
    paint === "fill"
      ? `<path class="gx-fill gx-${tone}" d="${d}"/>`
      : `<path class="gx-m ${cap} gx-${tone}" style="--w:${r1(w)}px" d="${d}"/>${paint === "ring" ? `<path class="gx-m ${cap} gx-under" style="--w:${r1(Math.max(0.6, w - 2.4))}px" d="${d}"/>` : ""}`,
  );
}
