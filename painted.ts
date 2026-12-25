/**
 * What a finished drawing really has on it: every stroke, dot and word, read back out of the picture itself (its SVG). The check on a redraw (shape.ts) holds
 * what the drawing says of itself (draw/shown.ts) against this, so that a drawing can't say one thing and show another.
 */
export type Pt = { x: number; y: number };
/** One run of a path without lifting the pen. */
export type Run = { pts: Pt[]; closed: boolean };
export type Stroke = {
  runs: Run[];
  cls: ReadonlySet<string>;
  /** How it is painted: a line, a dot or sign of its own, or a filled shape. */ as: "line" | "stamp" | "fill";
  w: number;
  /** The shape it is a stamp of, and whether its middle is left out. */ of?: string;
  hollow?: boolean;
  /** Its shade and its dashes, which tell one line from another. */ tone: string;
  dash: string;
  /** Painted faintly, as the readings behind an average are. */ faint: boolean;
};
export type Word = {
  text: string;
  /** Where it starts, ends or has its middle, by its anchor. */ x: number;
  /** The middle of its height. */ y: number;
  size: number;
  /** How many rows it takes, from the first. */ rows: number;
  anchor: "start" | "middle" | "end";
  cls: ReadonlySet<string>;
  /** Written slanted or straight up. */ turned: boolean;
};
export type Painted = { strokes: Stroke[]; words: Word[] };

const num = (s: string | undefined): number => Number(s ?? 0);

/** A path's own letters as runs of corners. Our drawings use straight strokes only. */
export function runsOf(d: string): Run[] {
  const out: Run[] = [];
  let at: Pt = { x: 0, y: 0 },
    run: Run | null = null;
  for (const [, how, rest] of d.matchAll(/([MLHVhvlzZ])([^MLHVhvlzZ]*)/g)) {
    const v = [...rest!.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map((m) => Number(m[0]));
    if (how === "z" || how === "Z") {
      if (run) {
        run.closed = true;
        at = { ...run.pts[0]! };
      }
      continue;
    }
    if (how === "M") {
      at = { x: v[0]!, y: v[1]! };
      run = { pts: [at], closed: false };
      out.push(run);
      continue;
    }
    const step = how === "L" || how === "l" ? 2 : 1;
    for (let i = 0; i + step <= v.length; i += step) {
      at =
        how === "L"
          ? { x: v[i]!, y: v[i + 1]! }
          : how === "l"
            ? { x: at.x + v[i]!, y: at.y + v[i + 1]! }
            : how === "H"
              ? { x: v[i]!, y: at.y }
              : how === "h"
                ? { x: at.x + v[i]!, y: at.y }
                : how === "V"
                  ? { x: at.x, y: v[i]! }
                  : { x: at.x, y: at.y + v[i]! };
      run?.pts.push(at);
    }
  }
  return out;
}
const plain = (s: string): string =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
const TONES = ["soft", "strong", "quiet", "ink", "deep", "pale"];

/** Reads a drawing back. Copies of marks that only an earlier step of the story shows are left out, for they aren't on the finished picture. */
export function painted(svg: string): Painted {
  const strokes: Stroke[] = [],
    words: Word[] = [],
    defs = new Map<string, string>(),
    open: { hidden: boolean; faint: boolean; defs: boolean }[] = [];
  let last: { word: Word; layer: string; next: number } | null = null,
    layer = "";
  for (const [, shut, tag, attrs, self, text] of svg.matchAll(/<(\/?)([a-z]+)((?:\s+[a-zA-Z:-]+="[^"]*")*)\s*(\/?)>([^<]*)/g)) {
    if (shut) {
      if (tag === "g" || tag === "defs") open.pop();
      continue;
    }
    const get = (name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(attrs!)?.[1],
      up = open.at(-1) ?? { hidden: false, faint: false, defs: false },
      cls = new Set((get("class") ?? "").split(/\s+/).filter(Boolean));
    if (tag === "defs" || tag === "g") {
      if (get("data-layer")) layer = get("data-layer")!;
      if (!self)
        open.push({
          hidden: up.hidden || [...cls].some((c) => c.startsWith("gx-till-")),
          faint: up.faint || cls.has("gx-faded"),
          defs: up.defs || tag === "defs",
        });
      continue;
    }
    if (tag === "path" && up.defs) {
      if (get("id")) defs.set(get("id")!, get("d") ?? "");
      continue;
    }
    if (up.hidden || up.defs) continue;
    if (cls.has("gx-under")) {
      // The ground painted over the middle of a dot makes a ring of it.
      const under = strokes.at(-1),
        w = num(/--w:([\d.]+)px/.exec(get("style") ?? "")?.[1]);
      if (under?.of && under.of === (get("href") ?? get("d")) && under!.as === "stamp" && w < under!.w) under!.hollow = true;
      continue;
    }
    if (tag === "path" || tag === "use" || tag === "circle" || tag === "rect") {
      const [x, y, w, h, cx, cy, r] = ["x", "y", "width", "height", "cx", "cy", "r"].map((k) => num(get(k))) as [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ],
        d =
          tag === "path"
            ? get("d")
            : tag === "use"
              ? defs.get((get("href") ?? "").slice(1))
              : tag === "rect"
                ? `M${x} ${y}H${x + w}V${y + h}H${x}Z`
                : `M${cx - r} ${cy - r}H${cx + r}V${cy + r}H${cx - r}Z`,
        style = get("style") ?? "";
      if (!d) continue;
      strokes.push({
        of: get("href") ?? d,
        runs: runsOf(d),
        cls,
        as: cls.has("gx-fill") ? "fill" : cls.has("gx-m") ? "stamp" : "line",
        w: num(/--w:([\d.]+)px/.exec(style)?.[1]),
        tone: TONES.find((t) => cls.has(`gx-${t}`) || cls.has(`gx-s-${t}`)) ?? "",
        dash: /stroke-dasharray:([^;]+)/.exec(style)?.[1]?.trim() ?? (cls.has("gx-guide") ? "guide" : ""),
        faint: up.faint || cls.has("gx-faded"),
      });
      continue;
    }
    if (tag !== "text") continue;
    const size = num(get("font-size")),
      turn = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(get("transform") ?? ""),
      x = turn ? Number(turn[1]) : num(get("x")),
      base = turn ? Number(turn[2]) : num(get("y")),
      anchor = (get("text-anchor") ?? "start") as Word["anchor"],
      top = base - 0.97 * size;
    // Rows written one under the other are one name.
    if (last && !turn && last.layer === layer && last.word.anchor === anchor && Math.abs(last.word.x - x) < 0.15 && Math.abs(last.next - top) < 0.6) {
      last.word.text += ` ${plain(text!)}`;
      last.word.rows++;
      last.word.y += (top + size * 1.24 - last.next) / 2;
      last.next = top + size * 1.24;
      continue;
    }
    const word: Word = { text: plain(text!), x, y: turn ? base : top + (size * 1.24) / 2, size, rows: 1, anchor, cls, turned: !!turn };
    words.push(word);
    last = turn ? null : { word, layer, next: top + size * 1.24 };
  }
  return { strokes, words };
}

/** The box round a run. */
export const boxOf = (r: Run): { l: number; t: number; r: number; b: number } => ({
  l: Math.min(...r.pts.map((p) => p.x)),
  t: Math.min(...r.pts.map((p) => p.y)),
  r: Math.max(...r.pts.map((p) => p.x)),
  b: Math.max(...r.pts.map((p) => p.y)),
});
/** Where a sign stands and what it is: its form without its place or its size. */
export function signs(s: Stroke): { x: number; y: number; form: string }[] {
  const each = s.runs.map((r) => {
      const b = boxOf(r),
        [w, h] = [b.r - b.l, b.b - b.t],
        size = Math.max(w, h),
        dot = size < 0.05;
      return {
        x: dot ? r.pts[0]!.x : (b.l + b.r) / 2,
        y: dot ? r.pts[0]!.y : (b.t + b.b) / 2,
        form: dot
          ? s.cls.has("gx-block")
            ? "square"
            : s.hollow
              ? "ring"
              : "dot"
          : `${r.closed ? "o" : ""}${r.pts.map((p) => `${Math.round(((p.x - b.l) / size) * 4)},${Math.round(((p.y - b.t) / size) * 4)}`).join(" ")}`,
      };
    }),
    out: { x: number; y: number; form: string }[] = [];
  // A cross is two strokes over one place.
  for (const q of each) {
    const had = out.at(-1);
    if (
      had &&
      q.form !== "dot" &&
      q.form !== "square" &&
      !had.form.includes("+") &&
      had.form !== q.form &&
      Math.hypot(had.x - q.x, had.y - q.y) < 0.6
    )
      had.form += `+${q.form}`;
    else out.push({ ...q });
  }
  return out;
}
