import { wordsOf } from "./alike";
import { stepsOf } from "./draw/order";
import { footnotes } from "./foot";
import type { Fault } from "./headline";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import { sentences } from "./text";

/**
 * What a title promises that a reader can't find in the rows: a group nobody names, and a run that stops before the
 * scale does. Neither makes a title false, so it stands. The model is asked once to put it right.
 */
const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"], numberOf = (t: string): number => (/^\d+$/.test(t) ? Number(t) : NUMBERS.indexOf(t.toLowerCase()));
const stems = (s: string): string[] => wordsOf(s).filter((w) => !w.small && w.n === undefined).map((w) => w.w), COUNTED = new RegExp(`\\b(?:(all|both|each of|every one of)\\s+)?(?:(?:the|our|my|its|their)\\s+)?(\\d{1,2}|${NUMBERS.slice(2).join("|")})\\s+((?:(?!(?:of|in|on|at|out|to|and|or|with|from|by|for|that|who|which)\\b)[a-z][a-z'\u2019-]*(?:\\s+|$|(?=[.,;:!?]))){1,3})`, "gi");

/** "All seven scheme streets" over nine rows, when nothing on the graph says which seven. */
export function unnamed(p: Copied, paper: Paper): Fault | null {
  const all = p.rows.length, what = new Set(stems(`${p.rowIs} ${p.rowsAre}`)); if (all < 3 || !what.size) return null;
  for (const m of p.title.matchAll(COUNTED)) {
    // "seven scheme streets": what is counted is a row, and the words before it say which ones.
    const n = numberOf(m[2]!), said = m[3]!.trim().split(/\s+/), at = said.findIndex((w) => stems(w).some((q) => what.has(q))), kind = stems(said.slice(0, at < 0 ? 0 : at).join(" ")), named1 = said.slice(0, at + 1).join(" "); if (n < 2 || n >= all || at < 0 || !kind.length) continue;
    // They are picked out, or their own names say it, or a line under the table does.
    const has = (s: string) => { const l = stems(s); return kind.length > 0 && kind.some((k) => l.includes(k)); }, own = p.rows.filter((r) => has(r.name)).length; if (p.strong.length === n || own === n || own === all - n || footnotes(p, paper).some(has)) continue;
    return { why: `it counts ${m[2]!.toLowerCase()} ${named1} and there are ${all} rows`, ask: `Your title counts ${m[2]!.toLowerCase()} ${named1}, there are ${all} rows, and nothing says which are meant. Give only those, or write a title about all ${all}.` };
  }
  return null;
}

const WARY = /\b(?:only|just|small|tiny|few|lean on|care|careful|caution|cautious|un?reliable|trust|outlier|exclud\w*|left out|leave out|ignore\w*|discount\w*|not count\w*|one-off|unusual|odd|broke\w*|fault\w*|error|missing|estimate\w*|incomplete|unfinished|partial|drop out|dropped out)\b/i, ROUND = (v: number, t: string) => v.toFixed(t.split(".")[1]?.length ?? 0) === Number(t).toFixed(t.split(".")[1]?.length ?? 0);
/** "From 24% to 67%" when the row after the second has 92%, and the write-up gives no reason to stop there. */
export function short(p: Copied, paper: Paper): Fault | null {
  const m = /\bfrom\s+[\u00a3$\u20ac]?(\d[\d,]*(?:\.\d+)?)\s*[^\s\d]{0,12}(?:\s+[a-z%\u00b0]{1,12}){0,2}?\s+(?:up |down |just |only |over |nearly )?to\s+(?:about |over |nearly |just |only )?[\u00a3$\u20ac]?(\d[\d,]*(?:\.\d+)?)/i.exec(p.title); if (!m) return null; const [a, b] = [m[1]!, m[2]!].map((t) => t.replace(/,/g, "")) as [string, string];
  const down = p.kind === "lines", names = down ? p.across.map((x) => x.name) : p.rows.map((r) => r.name); if (names.length < 3 || p.kind === "pairs" || p.kind === "cloud" || !down && !stepsOf(names)) return null;
  const lists = down ? p.rows.map((r) => r.cells.map((c) => c?.v)) : p.kind === "shares" ? [p.rows.map((r) => (r.cells[0] && r.cells[1]?.v ? (100 * r.cells[0].v) / r.cells[1].v : undefined)), p.rows.map((r) => r.cells[0]?.v)] : [p.rows.map((r) => r.cells[0]?.v)];
  for (const l of lists) {
    const at = (t: string) => l.flatMap((v, i) => (v !== undefined && ROUND(v, t) ? [i] : [])), [x, y] = [at(a), at(b)]; if (x.length !== 1 || y.length !== 1) continue; const [i, k] = [x[0]!, y[0]!], next = i === 0 && k > 0 ? k + 1 : i === l.length - 1 && k < i ? k - 1 : -1, v = l[next]; if (v === undefined) continue;
    // The title says where it stops, or it stops at the top or the bottom of the run and says so by going no further.
    const heard = (n: string) => { const own = wordsOf(n).filter((w) => !w.small), said = wordsOf(p.title); return own.length > 0 && own.every((w) => said.some((q) => q.w === w.w)); }; if (heard(names[k]!)) return null;
    const dp = b.split(".")[1]?.length ?? 0, shown = v.toFixed(dp), about = sentences(paper.text).filter((s) => new RegExp(`(?<![\\d.,])${shown.replace(".", "\\.")}(?![\\d]|[.,]\\d)`).test(s.text.replace(/(?<=\d),(?=\d{3})/g, "")) || s.text.toLowerCase().includes(names[next]!.toLowerCase())); if (about.some((s) => WARY.test(s.text) || WARY.test(s.under ?? ""))) return null;
    const sign = p.kind === "shares" && l === lists[0] ? "%" : "", end = names[next]!; return { why: `it stops at ${b}${sign} and the next is ${shown}${sign}`, ask: `Your title stops at ${b}${sign}, and ${end} after it has ${shown}${sign}. Go on to the last one, or leave the numbers out of the title.` };
  }
  return null;
}
const MOVED = new RegExp(`\\b(lowered|raised|cut|reduced|increased|halved|doubled|shortened|lengthened)\\s+(?:all\\s+|both\\s+|every\\s+|each\\s+)?(?:of\\s+)?(?:the\\s+|our\\s+|my\\s+)?(?:(?:\\d{1,2}|${NUMBERS.slice(2).join("|")})\\s+)?([a-z-]+)(?=\\s*(?:$|[,.;:]|(?:in|at|by|after|over|from|and|but|to)\\b))`, "i");
/** "Panels lowered all four rooms": the rooms are still as high, and nobody has said what came down. */
export function unsaid(p: Copied): Fault | null {
  const m = MOVED.exec(p.title); if (!m) return null; const rows = new Set(stems(`${p.rowIs} ${p.rowsAre}`)), what = stems(p.measure); if (!stems(m[2]!).some((w) => rows.has(w)) || stems(m[2]!).some((w) => what.includes(w)) || stems(p.title.slice(0, m.index)).some((w) => what.includes(w))) return null;
  return { why: `it says the ${m[2]!.toLowerCase()} were ${m[1]!.toLowerCase()} and not what was`, ask: `Your title says the ${m[2]!.toLowerCase()} were ${m[1]!.toLowerCase()}. Say what was ${m[1]!.toLowerCase()} in them, in words the write-up uses.` };
}
export const promised = (p: Copied, paper: Paper): Fault | null => unnamed(p, paper) ?? short(p, paper) ?? unsaid(p);
