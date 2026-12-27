/**
 * Whether a drawing is clear: no words over other words, none past an edge, no line through words, and no line that joins
 * words to a mark across the finding's line, a fitted line or another joining line. Read from the picture itself, so it
 * says what a person would see and not what the drawing code believes.
 */
import type { Laid } from "@/components/graphs/draw";
import { cuts, meet, type Box } from "@/components/graphs/draw/place";
import { guess, type Measure, type Weight } from "@/components/graphs/draw/text";

export type Word = Box & { t: string; cls: string; size: number };
const plain = (t: string) =>
    t
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&"),
  attr = (tag: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(tag)?.[1];

/** Every piece of text in a picture and the ink it covers: from the top of a capital to the foot of a "g". */
export function wordsOf(svg: string, m: Measure): Word[] {
  return [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].map((q) => {
    const cls = attr(q[1]!, "class") ?? "",
      size = Number(attr(q[1]!, "font-size")),
      x = Number(attr(q[1]!, "x")),
      y = Number(attr(q[1]!, "y")),
      t = plain(q[2]!),
      w = m(t, size, (/\bgx-f\b/.test(cls) ? "f" : /\bgx-b\b/.test(cls) ? "b" : "r") as Weight),
      a = attr(q[1]!, "text-anchor");
    return { t, cls, size, x: a === "end" ? x - w : a === "middle" ? x - w / 2 : x, y: y - 0.74 * size, w, h: 0.94 * size };
  });
}
type Seg = readonly [number, number, number, number];
/** The straight pieces of a path. */
function pieces(d: string): Seg[] {
  const out: Seg[] = [];
  let x = 0,
    y = 0,
    sx = 0,
    sy = 0;
  for (const q of d.matchAll(/([MLHVhvz])\s*([^MLHVhvz]*)/gi)) {
    const n = (q[2]!.match(/-?\d*\.?\d+/g) ?? []).map(Number),
      to = (a: number, b: number) => {
        out.push([x, y, a, b]);
        x = a;
        y = b;
      };
    if (q[1] === "M") {
      [x, y] = [n[0]!, n[1]!];
      sx = x;
      sy = y;
      for (let k = 2; k + 1 < n.length; k += 2) to(n[k]!, n[k + 1]!);
    } else if (q[1] === "L") for (let k = 0; k + 1 < n.length; k += 2) to(n[k]!, n[k + 1]!);
    else if (q[1] === "H") for (const v of n) to(v, y);
    else if (q[1] === "V") for (const v of n) to(x, v);
    else if (q[1] === "h") for (const v of n) to(x + v, y);
    else if (q[1] === "v") for (const v of n) to(x, y + v);
    else if (/z/i.test(q[1]!)) to(sx, sy);
  }
  return out;
}
export const linesOf = (svg: string) =>
  [...svg.replace(/<defs>[\s\S]*?<\/defs>/g, "").matchAll(/<path class="(gx-l[^"]*)" d="([^"]*)"/g)].map((q) => ({ cls: q[1]!, at: pieces(q[2]!) }));
/** Quiet lines that words may lie over, because each word has its own gap in them: the grid, its ticks and frame, and the plain ground behind a level line. */
const QUIET = /gx-(?:grid|tick|frame|level-back|guide-back)\b/;

export function faults(L: Laid, wide = 1): string[] {
  const out: string[] = [],
    T = wordsOf(L.svg, guess(wide)),
    P = linesOf(L.svg),
    // A tile whose words had no room is drawn larger and brought down (draw/core.ts), so its places are in the drawing's own units.
    box = /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(L.svg),
    W = box ? Number(box[1]) : L.width,
    H = box ? Number(box[2]) : L.height,
    r = Math.round;
  T.forEach((a, i) => {
    if (a.x < -0.6 || a.x + a.w > W + 0.6) out.push(`OUT "${a.t}" ${r(a.x)} to ${r(a.x + a.w)} of ${W}`);
    if (a.y < -1 || a.y + a.h > H + 1) out.push(`OVER "${a.t}" ${r(a.y)} to ${r(a.y + a.h)} of ${r(H)}`);
    for (const b of T.slice(i + 1)) {
      const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
        y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (x > 0.5 && y > 0.5) out.push(`CLASH "${a.t}" / "${b.t}" ${r(x)}x${r(y)}`);
    }
    // Side to side a line that only touches the words counts too.
    const ink = { x: a.x - 0.5, y: a.y + 1.5, w: a.w + 1, h: a.h - 3 },
      met = new Set(P.filter((p) => !QUIET.test(p.cls) && p.at.some((s) => cuts(...s, ink))).map((p) => p.cls.replace("gx-l ", "")));
    for (const c of met) out.push(`LINE ${c} through "${a.t}"`);
  });
  // A joining line may cross a grey line, or the level line of a limit. The finding's lines and a fitted or slanting line it may not.
  const leads = P.filter((p) => /gx-lead\b/.test(p.cls)).flatMap((p) => p.at),
    slant = (s: Seg) => Math.abs(s[2] - s[0]) > 2 && Math.abs(s[3] - s[1]) > 2,
    runs = [
      ...P.filter((p) => /gx-run\b/.test(p.cls) && !/gx-s-quiet/.test(p.cls)).flatMap((p) => p.at),
      ...P.filter((p) => /gx-guide\b/.test(p.cls)).flatMap((p) => p.at.filter(slant)),
    ],
    short = (s: Seg): Seg => {
      const n = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1,
        k = Math.min(0.4, 3 / n);
      return [s[0] + (s[2] - s[0]) * k, s[1] + (s[3] - s[1]) * k, s[2] - (s[2] - s[0]) * k, s[3] - (s[3] - s[1]) * k];
    };
  leads.forEach((a, i) => {
    const q = short(a);
    if (runs.some((b) => meet(q, b))) out.push(`LEAD across a run at ${r(a[0])},${r(a[1])}`);
    if (leads.slice(i + 1).some((b) => meet(q, short(b)))) out.push(`LEAD across a lead at ${r(a[0])},${r(a[1])}`);
  });
  return out;
}
/** Marks picked out in the strong shade that words lie over. */
export function covered(L: Laid, wide = 1): string[] {
  const T = wordsOf(L.svg, guess(wide)),
    h = L.hits;
  return h.x.flatMap((x, i) =>
    h.shade[i] === "strong"
      ? T.filter((t) => x > t.x - 1 && x < t.x + t.w + 1 && h.y[i]! > t.y && h.y[i]! < t.y + t.h).map(
          (t) => `"${t.t}" over a mark at ${Math.round(x)},${Math.round(h.y[i]!)}`,
        )
      : [],
  );
}
/** Where there are few marks, each can be told from its neighbours: no words lie over one, and no line that joins words to a mark runs over another. One that touches its own mark can't be helped. */
export function smudged(L: Laid, wide = 1, few = 60): string[] {
  const h = L.hits,
    r = Math.round,
    out: string[] = [];
  if (h.x.length > few) return out;
  const T = wordsOf(L.svg, guess(wide)),
    leads = linesOf(L.svg)
      .filter((p) => /gx-lead\b/.test(p.cls))
      .flatMap((p) => p.at);
  h.x.forEach((x, i) => {
    const y = h.y[i]!;
    for (const t of T)
      if (x > t.x - 1.5 && x < t.x + t.w + 1.5 && y > t.y && y < t.y + t.h) out.push(`"${t.t}" lies over the mark at ${r(x)},${r(y)}`);
    for (const [a, b, c, d] of leads) {
      const dx = c - a,
        dy = d - b,
        n = dx * dx + dy * dy || 1,
        k = ((x - a) * dx + (y - b) * dy) / n;
      if (k > 0 && k < 1 && Math.hypot(x - a - k * dx, y - b - k * dy) < 2 && Math.min(Math.hypot(x - c, y - d), Math.hypot(x - a, y - b)) > 9)
        out.push(`a joining line runs over the mark at ${r(x)},${r(y)}`);
    }
  });
  return [...new Set(out)];
}
