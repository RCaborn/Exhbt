import type { Settled } from "./card";
import { colOf, type View } from "./choose";
import { has, type Table } from "./table";

/**
 * What a title says about lines drawn side by side, held against the lines: who overtook whom, who rose
 * most, who stayed ahead, which way one of them went. True when it holds, words saying why when it
 * doesn't, and null when the title makes no claim of these kinds.
 */
type Row = { name: string; words: Set<string>; at: Map<number, number> };
const SKIP = /^(?:the|and|for|was|were|had|has|to|in|of|at|by|on|from|a|an|all|any|more|most|than|less|its|our|it)$/;
const stem = (w: string) => w.toLowerCase().replace(/['\u2019]s$/, "").replace(/(?:ies)$/, "y").replace(/(?<=[a-z]{3})s$/, "");
/** "Kiln A" is a name, and the "a" of "a kiln" isn't. */
const tokens = (s: string) => (s.match(/[\p{L}\d]+(?:['\u2019]s)?/gu) ?? []).filter((w, i) => (w === "A" && i > 0) || !SKIP.test(w.toLowerCase())).map(stem).filter((w) => !!w);
export function linesIn(t: Table, v: View): { rows: Row[]; times: number[]; said: Map<number, string> } | null {
  const x = colOf(t, v.x), by = colOf(t, v.by), y = colOf(t, v.y[0]); if (!x?.num || !by?.levels || !by.lv || !y?.num || v.y.length > 1) return null;
  const rows = by.levels.map((name): Row => ({ name, words: new Set(tokens(name)), at: new Map() })), said = new Map<number, string>();
  for (let i = 0; i < t.n; i++) { if (!t.keep[i] || !has(x, i) || !has(y, i) || by.lv[i]! < 0) continue; const r = rows[by.lv[i]!]!, k = x.num[i]!; if (r.at.has(k)) return null; r.at.set(k, y.num[i]!); said.set(k, (x.levels && x.lv ? x.levels[x.lv[i]!] : x.raw[i]) ?? ""); }
  const live = rows.filter((r) => r.at.size > 1), times = [...said.keys()].sort((a, b) => a - b); return live.length > 1 && times.length > 1 ? { rows: live, times, said } : null;
}
const LONG: Record<string, string> = { jan: "january", feb: "february", mar: "march", apr: "april", jun: "june", jul: "july", aug: "august", sep: "september", sept: "september", oct: "october", nov: "november", dec: "december" };
const UP = /\b(?:rose|rises?|risen|rising|grew|grows?|grown|growing|climb(?:s|ed|ing)?|jump(?:s|ed)|increas(?:es|ed|ing)|(?:went|gone|going|goes|crept|edged) up|gain(?:s|ed)|warm(?:s|ed|ing)|heated|soared|doubled|trebled|tripled)\b/i, DOWN = /\b(?:fell|falls?|fallen|falling|dropp?(?:s|ed|ing)|sank|shrank|shrunk|decreas(?:es|ed|ing)|declin(?:es|ed|ing)|(?:went|gone|going|goes|crept|edged) down|cool(?:s|ed|ing)|halved|dipped|slid|slipped|lost)\b/i;
const PASSED = /\b(?:overtook|overtakes?|overtaken|passed|went past|pulled ahead of|moved ahead of|went ahead of|moved above|rose above|climbed above|pulled past|caught and passed)\b/i, LED = /\b(?:stayed|stays|kept|remained|was always|were always|always|led|leads)\b.{0,12}\b(?:ahead|above|in front|on top|highest|throughout|every|all|from start)\b/i;
export function race(m: Settled, t: Table, v: View, s: string): true | string | null {
  const g = v.form === "time" ? linesIn(t, v) : null; if (!g) return null;
  const all = g.rows, shared = new Set([...all[0]!.words].filter((w) => all.every((r) => r.words.has(w)))), own = new Set(all.flatMap((r) => [...r.words]).filter((w) => !shared.has(w)));
  /** The lines some words name: those that have every telling word the words use. */
  const who = (q: string, near?: Row): Row[] => { const w = tokens(q).filter((k) => own.has(k)); if (!w.length) return []; const hit = all.filter((r) => w.every((k) => r.words.has(k))); if (hit.length < 2 || !near) return hit; const like = (r: Row) => [...r.words].filter((k) => near.words.has(k)).length, best = Math.max(...hit.filter((r) => r !== near).map(like)); return hit.filter((r) => r !== near && like(r) === best); };
  const last = g.times.at(-1)!, first = g.times[0]!, when = (q: string): number | undefined => { const low = tokens(q).map((w) => LONG[w] ?? w); return g.times.find((k) => { const l = tokens(g.said.get(k) ?? "").map((w) => LONG[w] ?? w); return l.length > 0 && l.every((w) => low.includes(w)); }); };
  const at = (r: Row, k: number) => r.at.get(k), gap = (a: Row, b: Row, k: number) => { const p = at(a, k), q = at(b, k); return p === undefined || q === undefined ? undefined : p - q; };
  if (/\b(?:not|never|no longer|nearly|almost|yet to)\b|n['\u2019]t\b/i.test(s)) return null;
  // "Reaching 91 members in 2024" is that line's own reading, there or at its end.
  const ends = (r: Row, k: number): true | string => { const q = /\b(?:reach(?:ed|ing)|hit(?:ting)?|ending (?:on|at)|finishing (?:on|at)|to) (?:about |around |nearly |almost |over |just )?[£$€]?(\d[\d,]*(?:\.(\d+))?)(?!\d|st|nd|rd|th)/i.exec(s); if (!q || /^(?:19|20)\d\d$/.test(q[1]!)) return true; const n = Number(q[1]!.replace(/,/g, "")), near = (x?: number) => x !== undefined && Math.abs(x - n) <= 0.5 * 10 ** -(q[2]?.length ?? 0) + 1e-9, k2 = when(s.slice(q.index)) ?? k; return near(at(r, k2)) || near(Math.max(...r.at.values())) && k2 === k ? true : `${q[1]} isn't where ${r.name} got to`; };
  const pass = PASSED.exec(s);
  if (pass) {
    const right0 = s.slice(pass.index + pass[0].length).split(/,|\b(?:reaching|with|when|after|and)\b/)[0]!, B = who(right0), A = who(s.slice(0, pass.index), B.length === 1 ? B[0] : undefined); if (A.length !== 1 || (B.length !== 1 && !/\b(?:everyone|all|both|every other|the (?:rest|others|other))\b/i.test(right0))) return A.length || B.length ? `"${pass[0]}", and which lines isn't clear` : null;
    const k = when(right0), rivals = B.length ? B : all.filter((r) => r !== A[0]);
    for (const b of rivals) { const d = g.times.map((q) => gap(A[0]!, b, q)).map((q, i) => ({ q, t: g.times[i]! })).filter((q) => q.q !== undefined), cross = d.findIndex((q, i) => i > 0 && q.q! > 0 && d.slice(0, i).some((z) => z.q! < 0 || (z.q === 0 && i === 1)) && d[i - 1]!.q! <= 0); if (cross < 0 || d.at(-1)!.q! <= 0) return `"${pass[0]}", and ${A[0]!.name} didn't go past ${b.name}`; if (k !== undefined && d[cross]!.t !== k && !d.some((q, i) => i > 0 && q.t === k && q.q! > 0 && d[i - 1]!.q! <= 0)) return `"${pass[0]}", and it wasn't in ${g.said.get(k)}`; }
    return ends(A[0]!, g.times.at(-1)!);
  }
  if (/\b(?:changed|changes?|swapped|traded) places\b|\bcrossed\b/i.test(s) && all.length === 2) { const d = g.times.map((q) => gap(all[0]!, all[1]!, q)).filter((q) => q !== undefined && q !== 0) as number[]; return d.length > 1 && Math.sign(d[0]!) !== Math.sign(d.at(-1)!) ? true : "they didn't change places"; }
  const led = LED.exec(s);
  if (led) { const A = who(s.slice(0, led.index)); if (A.length !== 1) return null; const B = who(s.slice(led.index + led[0].length), A[0]), rest = B.length === 1 && B[0] !== A[0] ? B : all.filter((r) => r !== A[0]); return g.times.every((k) => rest.every((b) => (gap(A[0]!, b, k) ?? 1) > 0)) ? true : `"${led[0]}", and ${A[0]!.name} wasn't, all the way`; }
  const up = UP.exec(s), down = DOWN.exec(s); if ((!up && !down) || (up && down)) return null;
  const mv = (up ?? down)!, way = up ? 1 : -1, tail = s.slice(mv.index + mv[0].length), k0 = when(tail), end = k0 !== undefined && k0 !== first && /\b(?:by|to|until|till|in|from)\b/i.test(tail) && !/\b(?:from|since)\b/i.test(tail) ? k0 : last, begin = /\b(?:from|since|after)\b/i.test(tail) && k0 !== undefined && k0 !== last ? k0 : first;
  const change = (r: Row) => { const a = at(r, begin) ?? r.at.get([...r.at.keys()].sort((p, q) => p - q)[0]!)!, b = at(r, end) ?? r.at.get([...r.at.keys()].sort((p, q) => p - q).at(-1)!)!; return b - a; };
  const head = s.slice(0, mv.index), size = /\b(?:the )?(most|fastest|quickest|furthest|least|slowest)\b|\bmore than (?:any|all|every|the others?|the rest)\b/i.exec(tail) ?? /\b(most|least)\b$/i.exec(head.trim());
  const every = /\b(?:every|each) (?:year|month|week|day|time|term|visit|stage|season|round|quarter)\b|\b(?:steadily|throughout|non-?stop)\b/i.test(tail), only = /\bonly\b/i.test(head), both = /\b(?:both|all|every|each)\b/i.exec(head), none = /\b(?:neither|none|no)\b/i.test(head), goes = (r: Row) => Math.sign(change(r)) === way && (!every || steps(r)); const steps = (r: Row) => { const q = [...r.at].filter(([k]) => k >= begin && k <= end).sort((a, b) => a[0] - b[0]).map(([, y]) => y); return q.every((y, i) => !i || Math.sign(y - q[i - 1]!) === way); };
  const A = who(head);
  if (A.length === 1) {
    const a = A[0]!; if (!goes(a)) return `"${mv[0]}", and ${a.name} didn't${every ? " every time" : ""}`;
    const rest = all.filter((r) => r !== a), other = /\b(more|faster|less|further) than\b(.*)$/i.exec(tail);
    if (size) { const least = /least|slowest/i.test(size[0]), mine = Math.abs(change(a)), theirs = rest.filter((r) => Math.sign(change(r)) === way).map((r) => Math.abs(change(r))); return theirs.every((q) => (least ? mine < q : mine > q)) ? true : `"${mv[0]} ${size[0]}", and another line did`; }
    if (other) { const hit = who(other[2]!, a), B = hit.length === 1 && hit[0] !== a ? hit : rest.length === 1 ? rest : []; if (B.length !== 1) return null; return (/less/i.test(other[1]!) ? change(a) * way < change(B[0]!) * way : change(a) * way > change(B[0]!) * way) ? true : `"${other[1]} than", and it wasn't`; }
    if (only) return rest.every((r) => Math.sign(change(r)) !== way) ? true : `"only", and another line did as well`;
    const joint = /\b(?:while|as|but|and|whereas)\b(.*)$/i.exec(tail); return joint && who(joint[1]!).length ? null : ends(a, end);
  }
  if (A.length > 1) { const sum = g.times.every((k) => A.every((r) => r.at.has(k))) ? Math.sign(A.reduce((n, r) => n + change(r), 0)) === way : A.every(goes); return sum ? true : `"${mv[0]}", and they didn't`; }
  if (none) return all.every((r) => !goes(r)) ? true : `"${mv[0]}", and one did`;
  if (both) return all.every(goes) ? true : `"${both[0]}", and not every line did`;
  return null;
}
