import { spoken, measures } from "./shared";
import { has, kept, set } from "../kit";
import { plainName } from "../../num";
import type { Col } from "../../table";
import type { Graph, Table, Material } from "../types";

/**
 * A run counted in turns: night 1, night 2, night 3, with one reading each. Its number is a time and no name, so the readings go along it in order. People, samples and plots
 * are numbered too, and their numbers only say which one.
 */
const ON = "night|day|lap|visit|attempt|go|try|shift|walk|ride|swim|dive|game|match|date",
  IN = "week|fortnight|month|year|session|season|term|quarter|round|trial|block|lesson|practice|cycle|hour|minute|wave|heat|over|set|bout",
  TURN = new RegExp(`^(?:(?:the )?(${ON}|${IN})s?)(?: ?(?:no|number|num|n|#))?\\.?$`, "i");
export const turnOf = (c: Col): string | null => TURN.exec(plainName(c.name).replace(/_/g, " ").trim())?.[1]?.toLowerCase() ?? null;
/** The one measure read once at each turn, or null where a turn comes twice, turns back, or was mostly left out. */
export function turnsIn(t: Table, m: Material): { x: Col; y: Col; turn: string } | null {
  const rows = kept(t),
    x = t.cols.find((c) => !c.made && !!c.num && !c.unit && !!turnOf(c));
  if (!x || rows.length < 12) return null;
  const v = rows.map((i) => (has(x, i) ? x.num![i]! : NaN)),
    way = Math.sign(v[1]! - v[0]!);
  // A few turns may be missing. One in three may not: "Week 1, 13, 26, 39" is when somebody looked, and no run.
  if (!way || v.some((q, k) => !Number.isInteger(q) || (k > 0 && Math.sign(q - v[k - 1]!) !== way))) return null;
  if (Math.abs(v.at(-1)! - v[0]!) + 1 > rows.length * 1.34) return null;
  // Somebody's or something's name beside the turn means that the rows are theirs.
  if (t.cols.some((c) => c !== x && !c.made && !c.num && c.type === "group" && new Set(rows.map((i) => c.raw[i])).size > 1)) return null;
  const ys = measures(t).filter((c) => c !== x && !turnOf(c) && rows.filter((i) => has(c, i)).length >= rows.length * 0.8),
    y =
      ys.length === 1
        ? ys[0]!
        : ys
            .map((c) => ({ c, n: spoken(c, m) }))
            .filter((q) => q.n)
            .sort((a, b) => b.n - a.n)[0]?.c;
  return y && new Set(rows.map((i) => y.num![i])).size > 2 ? { x, y, turn: turnOf(x)! } : null;
}
/** The turn's word where this graph runs along turns: "night". */
export const turning = (g: Graph): string => set(g, "turn", "");
export const manyTurns = (w: string): string => (w === "try" ? "tries" : w === "match" ? "matches" : `${w}s`);
/** "on night 8", "in week 3". */
export const onTurn = (w: string, n: string): string => `${new RegExp(`^(?:${IN})$`).test(w) ? "in" : "on"} ${w} ${n}`;
