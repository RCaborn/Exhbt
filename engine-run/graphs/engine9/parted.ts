import type { View } from "./choose";
import type { Move } from "./claims";
import { colOf } from "./choose";
import { centreSaid } from "./centre";
import { stats } from "./num";
import { has, type Table } from "./table";
import type { Said, Sentence } from "./text";

const BARE = /^(?:no|non|not|without|w\/o|un)[\s_-]?/i,
  WITHOUT = /\bwithout\b|\bno \w+|\bnone\b|\bnot\b/i;
/** The group a part of a sentence is about, where the file says it in a code: COV for "covered", NOCOV for "without it". */
function whose(levels: string[], part: string): string | null {
  const root = (l: string) =>
      l
        .toLowerCase()
        .replace(BARE, "")
        .replace(/[^a-z]/g, ""),
    words = part.toLowerCase().match(/[a-z]+/g) ?? [],
    plain = levels.find((l) => !BARE.test(l)),
    bare = levels.find((l) => BARE.test(l));
  if (levels.length === 2 && plain && bare && root(bare).startsWith(root(plain).slice(0, 3)) && root(plain).length >= 3) {
    if (WITHOUT.test(part)) return bare;
    return words.some((w) => w.startsWith(root(plain)) || (root(plain).startsWith(w) && w.length >= 4)) ? plain : null;
  }
  const hit = levels.filter((l) => root(l).length >= 3 && words.some((w) => w.startsWith(root(l))));
  return hit.length === 1 ? hit[0]! : null;
}
/**
 * "The fed plants went up while the others fell", over two lines along the same steps: each half of the sentence is held against its own line, from its first
 * average to its last and by the way it leans in between. Undefined where the sentence isn't of that kind, or no half says whose it is.
 */
/** "Covering kept heights up": they needn't have risen, but they can't have fallen. By itself it claims no rise, so it counts only beside another half that moves. */
const HELD = /\bke(?:pt|eps?)(?: (?!\w+ing\b)[\w'\u2019-]+){1,3} up\b/gi;
export function parted(
  t: Table,
  v: View,
  s: string,
  moved: Move[],
  who: (part: string) => string | null,
  said: Said[],
  all: readonly Sentence[],
): true | string | undefined {
  const x = colOf(t, v.x),
    y = colOf(t, v.y[0]),
    by = colOf(t, v.by);
  if (
    !["time", "cloud"].includes(v.form) ||
    v.y.length !== 1 ||
    !x ||
    !y?.num ||
    by?.levels?.length !== 2 ||
    !by.lv ||
    !(x.num || (x.ordered && x.lv))
  )
    return undefined;
  const held = [...s.matchAll(HELD)]
      .filter((q) => !moved.some((m) => m.at >= q.index && m.at < q.index + q[0].length))
      .map((q) => ({ at: q.index, way: 1, word: q[0], held: true })),
    ms: (Move & { held?: boolean })[] = moved.length ? [...moved, ...(held as (Move & { held?: boolean })[])] : moved;
  const cuts = [0, ...[...s.matchAll(/\b(?:while|whereas|where|but|and|as)\b|[,;]/gi)].map((q) => q.index), s.length],
    /* "Without the lid, heat fell; with it, it rose": a stretch with nothing moving in it opens the one that follows. */
    moving = (a: number, b: number) => ms.filter((q) => q.at >= a && q.at < b),
    ends = cuts.filter((b, i) => i === 0 || moving(cuts[i - 1]!, b).length > 0),
    parts = ends.slice(1).map((b, i) => ({ text: s.slice(ends[i], b), ms: moving(ends[i]!, b) }));
  if (parts.length !== 2 || parts.some((p) => new Set(p.ms.map((q) => q.way)).size > 1)) return undefined;
  const named = parts.map((p) => who(p.text) ?? whose(by.levels!, p.text)),
    k0 = named.findIndex(Boolean);
  if (k0 < 0 || named[0] === named[1]) return undefined;
  const other = by.levels.find((l) => l !== named[k0])!;
  named[1 - k0] ??= other;
  if (named[1 - k0] === named[k0]) return undefined;
  const centre = centreSaid(t, y, [x, by], said, all) ?? "median",
    way = (l: string) => {
      const g = by.levels!.indexOf(l),
        sets = new Map<number, number[]>();
      for (let i = 0; i < t.n; i++)
        if (t.keep[i] && has(x, i) && has(y, i) && by.lv![i] === g) {
          const k = x.num ? x.num[i]! : x.lv![i]!;
          (sets.get(k) ?? sets.set(k, []).get(k)!).push(y.num![i]!);
        }
      const p = [...sets].sort((a, b) => a[0] - b[0]).map(([, q]) => stats(q)![centre]);
      if (p.length < 3) return 0;
      const mid = (p.length - 1) / 2,
        avg = p.reduce((a, b) => a + b, 0) / p.length,
        lean = p.reduce((a, q, i) => a + (i - mid) * (q - avg), 0),
        step = p[p.length - 1]! - p[0]!;
      return Math.sign(lean) === Math.sign(step) ? Math.sign(step) : 0;
    };
  for (const [i, p] of parts.entries()) {
    const w = way(named[i]!),
      m = p.ms[0]!;
    if (!w && !m.held) return undefined;
    if (m.held ? w < 0 : w !== m.way) return `"${m.word}", and that line goes ${w > 0 ? "up" : "down"}`;
  }
  return true;
}
