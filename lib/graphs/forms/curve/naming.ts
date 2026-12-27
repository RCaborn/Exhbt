import { cuts, hit, type Box } from "@/components/graphs/draw/place";
import { namedLines } from "@/components/graphs/draw/tells";
import type { P } from "./shared";

/** One curve as the names need it: which it is, what it is called, and the line through its readings. */
export type Named = { k: number; name: string; at: readonly { x: number; y: number }[] };
export type Cast = { first: number; second: number; rest: number[] };

const SET =
    /\b(?:than|against|versus|vs\.?|unlike|compared (?:with|to)|like|as|match(?:ed|es)?|beat|out(?:did|grew|grows|lasted|lasts|ran|sold|paced|scored|performed|performs|shone|weighed|lived)|overtook|caught up with|behind|ahead of|over|above|below|while|but|whereas|only)\b|;|,\s(?:more|less|\p{L}+er)\b/iu,
  /** A title that opens with what the other is held against: "Unlike bare soil, mulch kept...". */ YARD1 =
    /^(?:unlike|compared (?:with|to)|against|next to|beside)\b/i,
  ALIKE = /(?<!un)\b(?:like|match(?:ed|es)?|same as|close to|kept up with|as [a-z]+ as)\b/i;

const heightAt = (c: Named, x: number): number | null => {
  const T = c.at;
  if (!T.length || x < T[0]!.x || x > T.at(-1)!.x) return null;
  const j = T.findIndex((q) => q.x >= x),
    b = T[j]!,
    a = T[j - 1] ?? b;
  return b.x === a.x ? b.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
};
const steps = (a: Named, b: Named): number[] => [...new Set([...a.at, ...b.at].map((q) => q.x))].sort((p, q) => p - q);
const apart = (a: Named, b: Named): number => {
  const d = steps(a, b).flatMap((x) => {
    const p = heightAt(a, x),
      q = heightAt(b, x);
    return p === null || q === null ? [] : [Math.abs(p - q)];
  });
  return d.length ? d.reduce((n, v) => n + v, 0) / d.length : Infinity;
};
/** Where two curves stand furthest from each other: that is where a title that sets one against the other is looking. */
export function widest(a: Named, b: Named): number {
  let at = a.at[0]?.x ?? 0,
    far = -1;
  for (const x of steps(a, b)) {
    const p = heightAt(a, x),
      q = heightAt(b, x);
    if (p !== null && q !== null && Math.abs(p - q) > far + 1e-9) {
      far = Math.abs(p - q);
      at = x;
    }
  }
  return at;
}

/**
 * Three curves or more, and a title that holds one of them against another: the one it is about is dark, the one it is held against is the lighter green, and the
 * rest go grey. Null where the title joins the two ("A and B both beat C") or names none by itself, and then nothing changes.
 */
export function cast(title: string, C: readonly Named[], hot: readonly number[]): Cast | null {
  if (C.length < 3 || C.length > 6 || hot.length !== 2 || !(SET.test(title) || YARD1.test(title))) return null;
  const names = C.map((c) => c.name),
    said = names.map((_, k) => {
      const two = namedLines(title, names).about[k]!;
      return two || namedLines(title, [names[k]!, ...names.filter((_n, j) => j !== k)]).about[0]!;
    }),
    low = title.toLowerCase(),
    place = (k: number) => {
      // "Route A" and "Route B" have no long word of their own, and are said in full, or by the letter alone: "faster than B".
      const esc = (t: string) => t.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        all = esc(names[k]!),
        // "Soil" isn't named by "bare soil", where that is a line of its own.
        rest = names
          .filter((n, j) => j !== k && n.trim().length > names[k]!.trim().length && new RegExp(all, "iu").test(n))
          .reduce((t, n) => t.replace(new RegExp(esc(n), "giu"), (m) => "_".repeat(m.length)), title),
        whole = rest.search(new RegExp(`(?<![\\p{L}\\p{N}])${all}(?![\\p{L}\\p{N}])`, "iu")),
        sign = /[ -]([B-HJ-Z]|\d{1,2})$/.exec(names[k]!.trim())?.[1];
      if (whole >= 0) return whole;
      // "In 3 days" is no batch 3: a number alone is a name only after "than" or "and", with nothing it counts.
      if (sign)
        return title.search(
          new RegExp(
            /\d/.test(sign) ? `(?<=\\b(?:than|and|or|did) )${sign}(?=$|[,;.](?!\\d))` : `(?<![\\p{L}\\p{N}.,])${sign}(?![\\p{L}\\p{N}%]|[.,]\\d)`,
            "u",
          ),
        );
      const own = names[k]!.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [],
        only = own.filter((w) => w.length > 2 && !names.some((n, j) => j !== k && n.toLowerCase().includes(w))),
        i = only.map((w) => low.search(new RegExp(`(?<![\\p{L}\\p{N}])${w}`, "u"))).filter((q) => q >= 0);
      return i.length ? Math.min(...i) : -1;
    },
    H = hot.map((k) => C.findIndex((c) => c.k === k)),
    // A third that the title names as well is no background: it is as light as the second.
    of = (first: number, second: number): Cast => ({
      first: C[first]!.k,
      second: C[second]!.k,
      rest: C.flatMap((c, j) => (j === first || j === second || place(j) >= 0 ? [] : [c.k])),
    });
  if (H.some((j) => j < 0)) return null;
  const at = H.map(place);
  if (at.every((i) => i >= 0)) {
    const [a, b] = at[0]! <= at[1]! ? [0, 1] : [1, 0],
      between = low.slice(at[a]!, at[b]!);
    if (YARD1.test(title)) return of(H[b]!, H[a]!);
    return SET.test(between) ? of(H[a]!, H[b]!) : null;
  }
  // Neither of the two is said by name, and a third is: that one is what they are held against. The one it came out like is told by the numbers.
  if (at.every((i) => i < 0)) {
    const yard = C.flatMap((_, j) => (!H.includes(j) && said[j] && place(j) >= 0 ? [j] : []));
    if (yard.length !== 1) return null;
    const [p, q] = H as [number, number],
      nearer = apart(C[p]!, C[yard[0]!]!) <= apart(C[q]!, C[yard[0]!]!) ? p : q;
    return ALIKE.test(title) ? of(nearer, yard[0]!) : null;
  }
  return null;
}

/** Whether names at the far end would mislead: the two have changed places since the title's own part of the curves, or lie on each other there. `near` is what counts as on each other. */
export function turnedRound(a: Named, b: Named, near: number): boolean {
  const x = widest(a, b),
    end = Math.min(a.at.at(-1)!.x, b.at.at(-1)!.x),
    d0 = heightAt(a, x)! - heightAt(b, x)!,
    d1 = (heightAt(a, end) ?? 0) - (heightAt(b, end) ?? 0);
  return d0 !== 0 && (d0 * d1 < 0 || Math.abs(d1) < near);
}

export type Placed = { k: number; box: Box; /** A short straight line back, where the name can't stand on its own curve. */ to?: [P, P] };
/**
 * A clear place for each name by its own line, as near as can be to `focus`: touching no reading and no line, and nearer to its own curve than to any other. The
 * names come in order of weight. Null where one of them has none.
 */
export function besideLines(
  L: readonly { k: number; line: readonly P[]; w: number; h: number }[],
  dots: readonly P[],
  rad: number,
  plot: Box,
  focus: number,
  walls: readonly [P, P][] = [],
): Placed[] | null {
  const out: Placed[] = [],
    segs = L.map((c) => c.line.slice(1).map((p, i): [P, P] => [c.line[i]!, p])),
    all = [...segs.flat(), ...walls],
    yOn = (c: (typeof L)[number], x: number): number | null => {
      const j = c.line.findIndex((p) => p[0] >= x);
      if (j < 0 || x < c.line[0]![0]) return null;
      const b = c.line[j]!,
        a = c.line[j - 1] ?? b;
      return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    },
    free = (b: Box) =>
      b.x >= plot.x &&
      b.y >= plot.y &&
      b.x + b.w <= plot.x + plot.w &&
      b.y + b.h <= plot.y + plot.h &&
      !out.some((o) => hit(b, o.box, 6) || (o.to && cuts(o.to[0][0], o.to[0][1], o.to[1][0], o.to[1][1], b))) &&
      !dots.some(([x, y]) => x > b.x - rad - 2 && x < b.x + b.w + rad + 2 && y > b.y - rad - 1 && y < b.y + b.h + rad + 1) &&
      !all.some(([p, q]) => cuts(p[0], p[1], q[0], q[1], { x: b.x - 1, y: b.y + 1, w: b.w + 2, h: b.h - 2 }));
  for (const [i, c] of L.entries()) {
    let best: Placed | null = null,
      cost = Infinity;
    for (let x = c.line[0]![0] + 2; x <= c.line.at(-1)![0]; x += 5) {
      const y = yOn(c, x)!,
        others = L.flatMap((o) => (o === c ? [] : [yOn(o, x)])).filter((v): v is number => v !== null);
      // Where two lines meet, a name says nothing of either.
      if (others.some((v) => Math.abs(v - y) < 9)) continue;
      for (const up of [true, false])
        for (const lift of [5, 12, 22, 34, 48])
          for (const slide of [-0.5, -0.15, -0.85, 0, -1]) {
            const b = { x: x + c.w * slide, y: up ? y - lift - c.h : y + lift, w: c.w, h: c.h },
              from: P = [x, y],
              to: P = [x, up ? b.y + b.h - 1 : b.y + 2],
              n = Math.abs(x - focus) / 7 + lift * 1.6 + Math.abs(slide + 0.5) * 6;
            if (n >= cost || !free(b)) continue;
            // Nothing between the name and its own line: no reading, and no other line.
            if (others.some((v) => (v - y) * (to[1] - y) > 0 && Math.abs(v - y) < Math.abs(to[1] - y) + c.h + 6 && Math.abs(v - y) < lift + c.h + 9))
              continue;
            if (
              lift > 5 &&
              (dots.some(([a, d]) => Math.abs(a - x) < rad + 2.5 && d > Math.min(y, to[1]) - 1 && d < Math.max(y, to[1]) + 1) ||
                out.some((o) => cuts(from[0], from[1], to[0], to[1], o.box)))
            )
              continue;
            best = { k: c.k, box: b, ...(lift > 12 ? { to: [[x, up ? y - 3 : y + 3], to] as [P, P] } : {}) };
            cost = n;
          }
    }
    if (!best) return null;
    out[i] = best;
  }
  return out;
}
