import { timesFit } from "./beside";
import { count as countOf } from "./claims";
import { measured } from "./measure";
import { squash } from "./num";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import { clausesOf, dirs, fieldOf, HELD, masked, mean, PT, ROW, same, sortOf as fieldSort, wayOf, type Clause, type Dir, type Ent, type Field, type Masked } from "./said";
import { wordsOf } from "./alike";
import { cellNumbers, written, type Written } from "./written";

/**
 * A sentence held against the copied rows: who had the most, who beat whom, what rose, how many did, which side of
 * the limit, how many times as much, whose number that is, which came first. Most sentences can be read in more ways
 * than one ("Mill Road was busiest in January": of the branches, or of its own months), so one is denied only when
 * every fair reading of it fails. What can't be read is left alone.
 */
export type On = { /** The row and the place a note stands by. */ i?: number; j?: number; /** Names of other things measured in the same material. A sentence about those isn't about this graph. */ others?: string[] };
/** The names of the other things measured in the same material: the headings and first cells of every table that aren't on this graph. */
export function othersOf(p: Copied, paper: Pick<Paper, "grids" | "long">): string[] {
  const mine = new Set([p.measure, ...p.rows.map((r) => r.name), ...p.across.map((a) => a.name)].map((n) => squash(n).toLowerCase())), out = new Set<string>();
  for (const g of [...paper.grids, ...paper.long]) { const first = g.cells.findIndex((r) => r.filter((c) => cellNumbers(c, g.comma).length).length > 1); for (const [i, r] of g.cells.entries()) for (const [j, c] of r.entries()) if ((i < Math.max(1, first) || j === 0) && c.length > 1 && c.length < 40 && /[A-Za-z]{3}/.test(c) && !mine.has(squash(c).toLowerCase())) out.add(squash(c)); if (out.size > 400) break; }
  return [...out];
}
/** Why the rows deny it, in plain words, or null. */
export function denied(p: Copied, text: string, on: On = {}): string | null {
  const s = squash(text ?? "").replace(/[\u2018\u2019]/g, "'"), f = s.length < 3 || /\?/.test(s) ? null : fieldOf(p, on.others); if (!f) return null;
  if (f.shape === "dates") return outOfOrder(f, masked(f, s));
  const m = masked(f, s), all = clausesOf(m), later = [...new Set(m.ents.filter((e) => e.of === "row").flatMap((e) => e.ks))], one = f.rows.length === 1 ? [0] : later.length && m.ents.filter((e) => e.of === "row").length === 1 ? later : [];
  let who = on.i !== undefined ? [on.i] : one, away = false, soft = false, met = f.rows.length === 1 || on.i !== undefined; const before: Asked[] = [];
  for (const [k, c] of all.entries()) {
    if (c.why || MIGHT.test(c.s)) continue; const own = c.rows.length > 0, rows = own ? c.rows : /^\s*,?\s*(?:and|but|while|whereas)?\s*(?:they|both|it|the others?|the rest)\b/i.test(c.s) || k > 0 || on.i !== undefined || one.length ? who : []; if (own) { who = c.rows; met = true; soft = false; }
    // "Costs rose while visits fell", with the costs not on this graph: nothing here can deny it.
    const d = dirs(f, c.s), first = Math.min(c.s.length, ...[d.find((x) => x.verb)?.at, d[0]?.at, c.s.search(CLAIM)].filter((x): x is number => x !== undefined && x >= 0)), ahead = c.s.slice(0, first).replace(/^\s*,?\s*(?:and|but|while|whereas|as|then|although|though)\b/i, " "), nouns = (t: string) => wordsOf(t.replace(new RegExp(`[${ROW}${PT}]+`, "g"), " ")).filter((w) => !w.small && w.n === undefined), lead = nouns(ahead), near = c.ents.find((e) => e.of === "row" && e.end <= first), about1 = near ? nouns(`${/\b(?:of|at|for|in|on|from)\s+(?:the\s+)?$/i.test(c.s.slice(0, near.at)) ? c.s.slice(0, near.at) : ""} ${/^'s?\s/.test(c.s.slice(near.end)) ? c.s.slice(near.end, first) : ""}`) : lead;
    const mine = about1.some((w) => f.subj.some((x) => same(x, w))), theirs = about1.some((w) => f.others.some((x) => same(x, w))) || ofAnother(f, c.s + (/^\s*,?\s*(?:(?:about|at|by|with|only|just|nearly|over)\s+)?[£$€]?\d/.test(all[k + 1]?.s ?? "") ? all[k + 1]!.s : ""));
    away = mine ? false : theirs ? true : own && !away ? false : away; if (away && !(own && !theirs)) continue;
    // "It was the fastest": on a graph of several, nobody has said what it is.
    if (!met && !own && f.rows.length > 1 && /^\s*,?\s*(?:(?:and|but|while|whereas|as|then|although|though|by|in|at|on|after|before)\s+(?:[^\s]+\s+){0,4}?)?(?:it|they|this|that|these|those|he|she|we|i|you)\b/i.test(c.s) && !/\bthose (?:with|in|on|who|from|without|aged)\b/i.test(c.s)) continue;
    const q: Asked = { f, m, c, k, on, rows, own, met: met && !soft, lone: lead.length > 0 && !mine && !c.ents.some((e) => e.end <= first), pts: c.pts, d }, why = belongs(q) ?? apart(q) ?? unlike(q, before) ?? ends(q) ?? than(q) ?? sooner(q) ?? howMany(q) ?? sideOf(q) ?? times(q) ?? passed(q) ?? peak(q) ?? moved(q) ?? bare(q); if (why) return why; before.push(q); if (own && !near && d.length) soft = true;
  }
  return f.shape === "cloud" ? together(f, m) : stepwise(f, m);
}
/** What someone thought, or what might be, claims nothing about the numbers. */
const MIGHT = /\b(?:would|should|might|expected|predicted|hoped|thought|supposed to|meant to)\b/i;
const CLAIM = /\b(?:[a-z]{2,}est|most|least|best|worst|twice|times|half|halv(?:ed|es)|doubl(?:ed|es)|trebled|tripled|than|as)\b|\d/i;
/** Its numbers are in another unit than the graph's, and none of them is on it: "mean size falls from 65.4 mm" on a graph of roundness. */
function ofAnother(f: Field, s: string): boolean { const l = written(s).filter((w) => /\d/.test(w.text) && w.unit && !/^(?:s|ms|min|mins|minutes?|hours?|h|days?|weeks?|months?|years?|%)$/i.test(w.unit)); return l.length > 0 && l.every((w) => !sameUnit(w.unit, f.unit) && !f.p.rows.some((r) => r.cells.some((x) => x && close(Math.abs(x.v), Math.abs(w.v))))); }
type Asked = { f: Field; m: Masked; c: Clause; k: number; on: On; /** The rows it is about: its own, or those the words before it were about. */ rows: number[]; own: boolean; /** They were named by now, and not only further on. */ met: boolean; /** What it speaks of isn't on the graph under any name we know. */ lone: boolean; pts: number[]; d: Dir[] };

/* ---------------- small things ---------------- */

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** Whether one of a list is at an end of it: the top for 1, the foot for -1, either for 0. Ties count. */
const isEnd = (l: (number | null | undefined)[], i: number, way: 1 | -1 | 0): boolean | null => { const v = l[i]; if (v === null || v === undefined) return null; const rest = l.filter((x, k): x is number => x !== null && x !== undefined && k !== i); if (!rest.length) return null; const top = rest.every((x) => v >= x || close(v, x)), low = rest.every((x) => v <= x || close(v, x)); return way > 0 ? top : way < 0 ? low : top || low; };
/** The same for a few of them together: none of the others goes past any of these. */
const areEnds = (l: (number | null | undefined)[], S: number[], way: 1 | -1 | 0): boolean | null => { if (S.length === 1) return isEnd(l, S[0]!, way); const mine = S.map((i) => l[i]).filter((x): x is number => x !== null && x !== undefined), rest = l.filter((x, k): x is number => x !== null && x !== undefined && !S.includes(k)); if (!mine.length || !rest.length) return null; const top = Math.min(...mine) >= Math.max(...rest), low = Math.max(...mine) <= Math.min(...rest); return way > 0 ? top : way < 0 ? low : top || low; };
const change = (f: Field, i: number, from = 0, to = f.V[i]!.length - 1): number | null => { const a = f.V[i]![from], b = f.V[i]![to]; return a === null || b === null || a === undefined || b === undefined ? null : b - a; };
const col = (f: Field, j: number) => f.V.map((r) => r[j] ?? null), wide = (f: Field) => f.V[0]!.length, every = (f: Field) => f.rows.map((_, i) => i);
const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0] ?? ""), named = (f: Field, S: number[]) => list(S.map((i) => f.rows[i]!)), isnt = (S: number[]) => (S.length > 1 ? "aren't" : "isn't");
/** One true reading is enough. No reading at all says nothing. */
const none = (l: (boolean | null)[]): boolean => { const v = l.filter((x): x is boolean => x !== null); return v.length > 0 && !v.some(Boolean); };
const NOT = /\b(?:not|never|hardly|barely|without|neither|nor|no longer|failed|fails|cannot|rather than|instead of|no (?:sign|clear|evidence|real|difference|change|more|less|better|worse|[a-z]+er)|nearly|almost|about as|as [a-z]+ as|the same|similar|equal(?:ly)?)\b|n't\b/i;
/** A "not" or a "nearly" before the word, in its own part of the sentence. */
const negated = (c: Clause, at: number): boolean => NOT.test(c.s.slice(0, at));
const SOME = "zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|\\d{1,3}", NUMS = SOME.split("|").slice(0, -1);
const num = (w?: string): number | undefined => { if (w === undefined) return undefined; const n = NUMS.indexOf(w.toLowerCase()); return n >= 0 ? n : countOf(w) ?? undefined; };
/** The row named nearest to a word: before it in its own part, after it, or whoever the sentence was about. */
function about(q: Asked, a: number, b = a): number[] { const l = q.c.ents.filter((e) => e.of === "row"); return l.filter((e) => e.end <= a).at(-1)?.ks ?? l.find((e) => e.at >= b)?.ks ?? q.rows; }
/** The first word of meaning after a place in a sentence, when it follows without a break. */
const nounAt = (s: string, at: number): string | undefined => { const x = /^\s+(?:(?:of|the|its|their|any)\s+)?([a-z][a-z-]+)/i.exec(s.slice(at)); return x && !/^(?:in|on|at|by|to|for|from|with|and|or|of|than|after|before|when|while|over|under|during|across|between|as|but|if|is|was|were|are|did|had|has|on)$/i.test(x[1]!) ? x[1]! : undefined; };
const meets = (l: { w: string }[], word: string) => wordsOf(word).some((w) => !w.small && l.some((k) => same(k, w)));
const CHANGED = /^(?:rises?|falls?|drops?|jumps?|gains?|increases?|decreases?|loss(?:es)?|improvements?|changes?|differences?|gaps?|slowdowns?|climbs?|cuts?|savings?|swings?|shifts?|moves?|effects?)$/i, AFFECT = /\b(?:hurt|harmed|damaged|affected|changed|helped|benefit(?:ed|ted)|improved|worsened|mattered|moved|suffered|saved|gained|lost|varied|differed|responded|suffer|help(?:s)?|hurts|improves|changes|made (?:the )?(?:most|more|biggest) difference|slowed)\b/i;

/* ---------------- each kind of claim ---------------- */

/** A place whose own name begins like this says when or where, and isn't a thing the word before it describes. */
const LEADS = /^\s*(?:before|after|at|in|on|by|during|straight|over|under)\b/i;
const EST = /\b([a-z]{2,}est|most|least|best|worst|top|favourite)\b/gi, PLAIN = /^(?:interest|forest|harvest|honest|modest|request|contest|west|guest|quest|chest|invest|protest|suggest|rest|test|tempest|midwest|manifest|arrest|digest|budapest|behest|nest|vest|crest|priest)$/i;
/** "The venue cost the most", "Cress came up quickest on the windowsill", "warmest in March". */
function ends(q: Asked): string | null {
  const { f, c, on } = q, s = c.s;
  for (const e of s.matchAll(EST)) {
    const word = e[1]!.toLowerCase(), at = e.index, end = at + e[0].length, before = s.slice(0, at), after = s.slice(end); if (PLAIN.test(word) || negated(c, at) || /\b(?:second|third|fourth|next|joint|equal|among|one of|two|three|four|five|at|very|last|not|of|within|near|from)\s+(?:the\s+)?$/i.test(before) || /\b(?:together|combined|in all|in total)\b/i.test(s) || /^\s+(?:[a-z]+\s+){0,2}(?:for (?:its|their) |per |relative to )/i.test(after)) continue;
    // "Most people", "the lowest dose", "the strongest upright bar": how many, or which one is meant.
    if (word === "most" && !/\bthe\s+$/i.test(before) && /^\s+(?:of\s|people\b|pupils\b|students\b|days\b)/i.test(after) || new RegExp(`^\\s+${ROW}`).test(after) || f.shape !== "cloud" && new RegExp(`^\\s+${PT}`).test(after) && !LEADS.test(q.m.raw.slice(c.at + end)) || word === "top" && !/^\s+(?:reason|choice|answer|spot|score|of)\b/i.test(after)) continue;
    let way = wayOf(f, word), noun = nounAt(s, end), stop = end; if (/^(?:most|least)$/.test(word) && noun) { const k = word === "most" ? 1 : -1; if (/^(?:popular|common|frequent|likely|often)$/i.test(noun)) { way = k; noun = undefined; } else if (/^(?:expensive|costly)$/i.test(noun)) { if (f.sort !== "cost") continue; way = k; noun = undefined; } else if (/(?:ed|ing|ful|ous|ive|able|ible|al|ant|ent|ular|ly)$/i.test(noun) && !meets(f.known, noun)) continue; stop = end; }
    if (way === null && f.shape !== "cloud") continue; const to: 1 | -1 | 0 = way ?? 0, S = about(q, at, stop), some = S.length > 0 && S.length < f.rows.length, turn = noun !== undefined && CHANGED.test(noun), dir = q.d.filter((d) => d.verb).at(-1)?.way ?? (noun && /^(?:gain|improvement)/i.test(noun) ? f.good : noun && /^(?:rise|increase|jump|climb)/i.test(noun) ? 1 : noun && /^(?:fall|drop|decrease|loss|cut|slowdown|saving)/i.test(noun) ? (/^slowdown/i.test(noun) ? (f.sort === "time" ? 1 : -1) : -1) : 0), most = /^(?:most|biggest|largest|greatest|furthest|farthest|fastest|quickest|steepest|best|top|highest)$/.test(word) ? 1 : /^(?:least|smallest|lowest|slowest)$/.test(word) ? -1 : 0;
    const says: (boolean | null)[] = [], pull = turn || most !== 0 && /^(?:most|least|furthest|farthest|fastest|quickest|steepest)$/.test(word) && (dir !== 0 || AFFECT.test(s));
    // How far each went, where that is what the words are about.
    if (pull && (wide(f) > 1 || f.signed || turn && f.V.flat().some((v) => v !== null && v < 0))) { if (!S.length) continue; const D = f.V.map((r, i) => { const d = wide(f) > 1 ? change(f, i) : r[0] ?? null; return d === null ? null : dir ? d * dir : Math.abs(d); }); if (some) says.push(areEnds(D, S, most as 1 | -1 | 0), ...(noun && !turn && meets(f.known, noun) && wide(f) > 1 ? [areEnds(f.V.map(mean), S, to)] : [])); if (none(says)) return `${named(f, S)} ${isnt(S)} the one that changed ${word}`; continue; }
    if (turn && !f.sense) continue;
    if (noun && !turn && (!meets(f.known, noun) || f.shape === "shares" && meets(wordsOf(f.p.across[1]?.name ?? ""), noun))) { if (f.shape === "shares" && f.P) { if (some && (meets(f.known, noun) || !/^(?:people|pupils|students|users|visitors|customers|patients)$/i.test(noun))) says.push(areEnds(f.P.map((r) => r[1] ?? null), S, to), areEnds(f.P.map((r) => r[0] ?? null), S, to), areEnds(col(f, 0), S, to)); if (none(says)) return `${named(f, S)} ${isnt(S)} ${word}`; continue; } if (meets(f.others, noun) || /^(?:best|worst|top)$/.test(word)) continue; }
    if (f.shape === "cloud") { const next = c.ents.find((x) => x.of === "pt" && x.at >= end && x.at - end < 8)?.ks, cols = next ?? (noun && [0, 1].some((j) => meets(wordsOf(f.pts[j]!), noun)) ? [0, 1].filter((j) => meets(wordsOf(f.pts[j]!), noun)) : [0, 1]); if (some) for (const j of cols) { const w = wayOf({ ...f, sort: sideOf1(f, j) }, word); says.push(w === null ? null : areEnds(col(f, j), S, w)); } if (none(says)) return `${named(f, S)} ${isnt(S)} ${word}`; continue; }
    if (some) {
      const P = from(q, at), cols = P.length ? P : f.V[0]!.map((_, j) => j); if (f.shape === "shares" && f.P) says.push(areEnds(f.P.map((r) => r[0] ?? null), S, to), ...(noun ? [areEnds(f.P.map((r) => r[1] ?? null), S, to)] : []));
      for (const j of cols) says.push(areEnds(col(f, j), S, to)); if (wide(f) > 1 && !P.length) says.push(areEnds(f.V.map(mean), S, to), S.some((i) => f.V[i]!.some((_, j) => isEnd(f.V.flat(), i * wide(f) + j, to))));
      if (P.length && f.shape !== "dots") for (const i of S) for (const j of P) says.push(isEnd(f.V[i]!, j, to)); if (none(says)) return `${named(f, S)} ${isnt(S)} the one with the ${word}`; continue;
    }
    const P = from(q, at); if (P.length && P.length < f.pts.length) { const over = S.length ? S : every(f); says.push(areEnds(f.pts.map((_, j) => mean(over.map((i) => f.V[i]![j]))), P, to)); for (const j of P) for (const i of over) says.push(isEnd(f.V[i]!, j, to)); if (none(says)) return `${list(P.map((j) => f.pts[j]!))} isn't where it was ${word}`; }
    void on;
  }
  // "The peak" and "the low point" by a mark: it has to be one.
  const t = on.i !== undefined && !c.ents.length ? /^\s*(?:the\s+)?(?:(?:highest|top|very)\s+)?(peak|high point|high|low point|low|dip|trough|top)\s*[.!]?$/i.exec(s) : null; if (t && on.i !== undefined) { const j = on.j ?? 0, way = /low|dip|trough/i.test(t[1]!) ? -1 : 1, v = [isEnd(f.V[on.i]!, j, way), isEnd(col(f, j), on.i, way), isEnd(f.V.flat(), on.i * wide(f) + j, way)]; if (none(v)) return `its point isn't the ${t[1]}`; }
  return null;
}
const sideOf1 = (f: Field, j: number): Field["sort"] => { const n = f.pts[j]!, m = measured(n); return fieldSort(m.unit ?? m.tail, m.name || n); };
/** The places a word is about: "slowest from 256" is 256 and all after it. */
function from(q: Asked, word: number): number[] {
  const { f, c, on } = q, l = c.ents.filter((e) => e.of === "pt"), e = l.find((x) => x.at >= word) ?? l.at(-1); if (!e) return on.j !== undefined && !q.own ? [on.j] : []; if (f.shape === "lines" && e.ks.length === 1) { const by = c.s.slice(0, e.at); if (/\b(?:from|since|after|beyond|past)\s+(?:the\s+)?$/i.test(by)) return f.pts.map((_, j) => j).filter((j) => j >= e.ks[0]!); if (/\b(?:until|till|up to|before)\s+(?:the\s+)?$/i.test(by)) return f.pts.map((_, j) => j).filter((j) => j <= e.ks[0]!); } return e.ks;
}

const REST = /^\s*(?:any (?:of )?(?:the )?others?|any other|all (?:of )?the others?|(?:the|its) others?|the rest|everyone else|either of the others?|(?:either of )?the other (?:two|three|four|five|six|seven))\b(.{0,24})/i;
/** "Barley dropped more than wheat", "The south wall lost more heat than the east wall", "more than any other day's". */
function than(q: Asked): string | null {
  const { f, c, d } = q, t = /\b(?:than|outsold|outnumbered|outweighed|outscored|beats?|beating)\b/i.exec(c.s); if (!t) return null; const beat = !/^than$/i.test(t[0]), before = c.s.slice(0, t.index), after = c.s.slice(t.index + t[0].length), cmp = beat ? ({ way: (/^beat/i.test(t[0]) ? f.good || (f.sort === "time" ? -1 : 1) : 1) as 1 | -1, at: t.index, end: t.index, word: t[0], verb: false } satisfies Dir) : d.filter((x) => !x.verb && x.end <= t.index).at(-1); if (!cmp || NOT.test(c.s.slice(0, cmp.at))) return null;
  // The two words belong together, with a noun or a few names between them at most.
  if (!beat && before.slice(cmp.end).replace(new RegExp(`[${ROW}${PT}]+`, "g"), " x ").split(/\s+/).filter(Boolean).length > 9) return null; if (/^\s*(?:half|twice|double|three times|\d|we|i|they|expected|usual|normal|average|a (?:third|quarter|half))\b/i.test(after)) return twice(q, cmp);
  const L = c.ents.filter((e) => e.end <= t.index), R = c.ents.filter((e) => e.at >= t.index), rest = REST.exec(after), verb = d.filter((x) => x.verb && x.end <= t.index).at(-1), of = (l: Ent[], k: "row" | "pt") => l.filter((e) => e.of === k);
  const A = of(L, "row").at(-1)?.ks ?? (q.own && !of(R, "row").length ? c.rows : q.rows.length < f.rows.length ? q.rows : []), B = rest ? every(f).filter((i) => !A.includes(i)) : of(R, "row")[0]?.ks ?? [], X = of(L, "pt").at(-1)?.ks ?? [], Y = rest && !A.length ? f.pts.map((_, j) => j).filter((j) => !X.includes(j)) : of(R, "pt")[0]?.ks ?? [];
  const how = /^(?:more|less|better|worse|further|farther|faster)$/i.test(cmp.word) && !nounAt(c.s, cmp.end) && (verb || AFFECT.test(before.slice(0, cmp.at))), sum = rest && /\b(?:together|combined|put together|added)\b/i.test(rest[1]!);
  if (A.length && B.length && !A.some((i) => B.includes(i))) {
    const says: (boolean | null)[] = [], win = (a: number | null, b: number | null, w = cmp.way) => (a === null || b === null ? null : Math.sign(a - b) === w && !close(a, b));
    // Against each of the rest, or against two groups' averages.
    const beats = (v: (number | null)[]) => (rest && !sum ? A.map((i) => B.every((b) => win(v[i] ?? null, v[b] ?? null) !== false) && v[i] !== null) .some(Boolean) : sum ? win(mean(A.map((i) => v[i])), B.reduce<number | null>((n, b) => (n === null || v[b] === null ? n : n + v[b]!), 0)) : win(mean(A.map((i) => v[i])), mean(B.map((i) => v[i]))));
    if (how && wide(f) > 1) { const w = verb?.way ?? (f.good && /\b(?:help|benefit|improv|gain)\w*/i.test(before) ? f.good : 0), amount = /^(?:less)$/i.test(cmp.word) ? -1 : 1, D = f.V.map((_, i) => { const x = change(f, i); return x === null ? null : (w ? x * w : Math.abs(x)) * amount; }), one = (l: number[]) => mean(l.map((i) => D[i])); says.push(rest ? A.some((i) => B.every((b) => (D[i] ?? 0) >= (D[b] ?? 0))) : (() => { const a = one(A), b = one(B); return a === null || b === null ? null : a > b; })()); if (none(says)) return `${named(f, A)} didn't change ${cmp.word} than ${rest ? "the rest" : named(f, B)}`; return null; }
    if (f.shape === "shares" && f.P && !/\bshare|\bproportion|\bpercentage|\brate|\blikel/i.test(c.s)) says.push(beats(f.P.map((r) => r[0] ?? null))); if (f.shape === "cloud") return null;
    const P = q.pts.length ? q.pts : f.V[0]!.map((_, j) => j); for (const j of P) says.push(beats(col(f, j))); if (P.length > 1) says.push(beats(f.V.map((r) => mean(P.map((j) => r[j]))))); return none(says) ? `${named(f, A)} ${isnt(A)} ${cmp.word} than ${rest ? "the rest" : named(f, B)}` : null;
  }
  if (X.length && Y.length && !X.some((j) => Y.includes(j)) && f.shape !== "cloud") {
    const over = c.rows.length ? c.rows : q.rows.length ? q.rows : every(f), win = (r: (number | null)[]) => { const a = mean(X.map((j) => r[j])), b = rest ? null : mean(Y.map((j) => r[j])); return a === null ? null : rest ? Y.every((j) => r[j] === null || Math.sign(a - r[j]!) === cmp.way) : b === null ? null : Math.sign(a - b) === cmp.way; }, says = over.map((i) => win(f.V[i]!)); says.push(win(f.V[0]!.map((_, j) => mean(over.map((i) => f.V[i]![j]))))); return none(says) ? `${list(X.map((j) => f.pts[j]!))} isn't ${cmp.word} than ${list(Y.map((j) => f.pts[j]!))}` : null;
  }
  return null;
}
/** "Mouldy in the bathroom before the kitchen": for days and times, before is less. */
function sooner(q: Asked): string | null {
  const { f, c } = q, t = f.sort === "time" && f.shape === "dots" ? /\b(before|after|ahead of)\b/i.exec(c.s) : null; if (!t || negated(c, t.index)) return null; const A = c.ents.filter((e) => e.of === "row" && e.end <= t.index).at(-1)?.ks, B = c.ents.find((e) => e.of === "row" && e.at >= t.index && e.at - t.index < 14)?.ks; if (!A || !B || A.some((i) => B.includes(i))) return null;
  const a = mean(A.map((i) => f.V[i]![0])), b = mean(B.map((i) => f.V[i]![0])); return a !== null && b !== null && Math.sign(a - b) === (/after/i.test(t[1]!) ? -1 : 1) ? `${named(f, A)} didn't come ${t[1]} ${named(f, B)}` : null;
}
/** "Copper warmed more than twice as much as aluminium" says more, whatever the number of times. */
function twice(q: Asked, cmp: Dir): string | null { const { f, c } = q, as = /\bas\s+(?:(?:the|a)\s+)?$/i, B = c.ents.find((e) => e.of === "row" && e.at > cmp.end && as.test(c.s.slice(0, e.at)))?.ks, A = c.ents.filter((e) => e.of === "row" && e.end <= cmp.at).at(-1)?.ks ?? q.rows; if (!B || !A.length || A.some((i) => B.includes(i)) || wide(f) > 1) return null; const a = mean(A.map((i) => f.V[i]![0])), b = mean(B.map((i) => f.V[i]![0])); return a !== null && b !== null && a < b ? `${named(f, A)} ${isnt(A)} more than ${named(f, B)}` : null; }

/** "The new route was slower in the evening", "Fewer people noticed the sign after the move": the other one is what it is compared with. */
function bare(q: Asked): string | null {
  const { f, c, d } = q; if (/\bthan\b|\bas\b|\btimes\b|\btwice\b|\([^)]*$/i.test(c.s.slice(0, d.find((x) => !x.verb)?.end ?? 0)) || /\bthan\b|\bas\b/i.test(c.s) || f.shape === "cloud" || /^\s*,?\s*(?:with|by|at|for)\b/i.test(c.s)) return null; const cmp = d.filter((x) => !x.verb); if (cmp.length !== 1 || negated(c, cmp[0]!.at) || d.some((x) => x.verb)) return null; const x = cmp[0]!, noun = nounAt(c.s, x.end);
  // "Each stronger dose", "homes with more people": it says which ones, and claims nothing.
  if (/\b(?:each|every|the|with|at|with each|from|of)\s+$/i.test(c.s.slice(0, x.at)) || noun && !meets(f.known, noun) && !/^(?:often|likely|people|pupils|students)$/i.test(noun) && !/(?:ly)$/i.test(noun) || HELD.test(c.s.slice(x.end, x.end + 2)) && !LEADS.test(q.m.raw.slice(c.at + x.end))) return null;
  const S = about(q, x.at, x.end), P = q.pts.length ? q.pts : q.on.j !== undefined && !q.own ? [q.on.j] : [], says: (boolean | null)[] = [], win = (a: number | null | undefined, b: number | null | undefined) => (a === null || b === null || a === undefined || b === undefined ? null : Math.sign(a - b) === x.way);
  if (wide(f) > 1) { if (!P.length || P.length >= f.pts.length) return null; const rows = S.length ? S : every(f), rest = f.pts.map((_, j) => j).filter((j) => !P.includes(j)); for (const i of rows) says.push(win(mean(P.map((j) => f.V[i]![j])), mean(rest.map((j) => f.V[i]![j]))), ...P.map((j) => (j ? win(f.V[i]![j], f.V[i]![0]) : null)), ...(rows.length < f.rows.length && !(f.shape === "pairs" && c.ents.find((e) => e.of === "pt") && (c.ents[0]!.of === "pt" || /^(?:after|before|pre|post|since|following)\b/i.test(f.pts[P[0]!]!))) ? P.map((j) => win(f.V[i]![j], mean(f.V.filter((_, z) => z !== i).map((r) => r[j])))) : [])); return none(says) ? `it isn't ${x.word} at ${list(P.map((j) => f.pts[j]!))}` : null; }
  if (!S.length || S.length >= f.rows.length || !q.own && q.on.i === undefined) return null; const rest = every(f).filter((i) => !S.includes(i)), cols = f.shape === "shares" && f.P ? [col(f, 0), f.P.map((r) => r[0] ?? null)] : [col(f, 0)]; for (const v of cols) { const a = mean(S.map((i) => v[i])); says.push(win(a, mean(rest.map((i) => v[i]))), ...rest.map((i) => win(a, v[i]))); } return none(says) ? `${named(f, S)} ${isnt(S)} ${x.word}` : null;
}

type Did = { say: string; is: (i: number) => boolean | null; /** The same said more loosely: ever over it, or not the other way. */ loose?: (i: number) => boolean | null };
const LINE = /\b(?:limit|target|threshold|goal|standard|guideline|line|minimum|maximum|cut-?off|aim|brief|timetable|budget)\b/i;
/** Each thing a row can have done that these words may mean: went up, went down, was over the line, made a loss. */
function doing({ f, c, pts, d }: Asked): Did[] {
  const l = f.limit, s = c.s, about1 = l !== undefined && (LINE.test(s) || new RegExp(`(?<![\\d.,])${String(l).replace(".", "\\.")}(?![\\d]|[.,]\\d)`).test(s.replace(/(\d),(?=\d{3})/g, "$1")));
  if (about1) {
    const most = f.sort === "time" || f.sort === "cost" || /\b(?:limit|guideline|maximum|threshold|budget|timetable)\b/i.test(`${s} ${f.p.limit!.name}`), over = /\b(?:over|above|past|exceed\w*|beyond|more than|higher than|longer than|passed|broke)\b/i.test(s), under = /\b(?:under|below|within|less than|lower than|shorter than|short of)\b/i.test(s), missed = /\b(?:missed|failed|broke)\b/i.test(s), met = /\b(?:met|hit|kept to|reached|cleared|clears|meets)\b/i.test(s), way = over && !under ? 1 : under && !over ? -1 : missed ? (most ? 1 : -1) : met ? (most ? -1 : 1) : 0; if (!way) return [];
    const at = (v: number | null | undefined) => (v === null || v === undefined ? null : way > 0 ? v > l! || met && close(v, l!) : v < l! || met && close(v, l!)), cols = pts.length ? pts : f.V[0]!.map((_, j) => j), stay = /\b(?:stay\w*|kept|remain\w*|always|every|never)\b/i.test(s), seen = (i: number) => cols.map((j) => at(f.V[i]![j])).filter((x): x is boolean => x !== null);
    return [{ say: `${way > 0 ? "over" : "under"} ${l}`, is: (i) => { const v = seen(i); return v.length ? (stay ? v.every(Boolean) : v.at(-1)!) : null; }, loose: (i) => { const v = seen(i); return v.length ? v.some(Boolean) : null; } }];
  }
  const low = f.V.flat().some((v) => v !== null && v < 0), sign = (w: 1 | -1, say: string): Did => ({ say, is: (i) => { const v = mean(f.V[i]!); return v === null ? null : Math.sign(v) === w; } });
  if (low && /\b(?:made a loss|lost money|in the red|ran at a loss|below zero|below nothing)\b/i.test(s)) return [sign(-1, "made a loss")]; if (low && /\b(?:made (?:a profit|money)|in profit|in the black)\b/i.test(s)) return [sign(1, "made a profit")];
  const verb = d.filter((x) => x.verb).at(-1), adj = d.filter((x) => !x.verb).at(-1); if (/\bthan\b/i.test(s) && adj) { const t = s.search(/\bthan\b/i), B = c.ents.find((e) => e.of === "row" && e.at > t)?.ks; if (B) return [{ say: `${adj.word} than ${named(f, B)}`, is: (i) => { if (B.includes(i)) return null; const a = mean(f.V[i]!), b = mean(B.map((k) => mean(f.V[k]!))); return a === null || b === null ? null : Math.sign(a - b) === adj.way; } }]; }
  if (wide(f) < 2) return f.signed && verb ? [sign(verb.way, `went ${verb.way > 0 ? "up" : "down"}`)] : [];
  // "Own brand was cheaper for all four": one place across against the other.
  const out: Did[] = [], P = pts.length === 1 && f.shape === "pairs" ? pts[0]! : -1; if (P >= 0 && adj) return [{ say: `${adj.word} for ${f.pts[P]}`, is: (i) => { const a = f.V[i]![P], b = f.V[i]![1 - P]; return a === null || b === null || a === undefined || b === undefined ? null : Math.sign(a - b) === adj.way; } }];
  const x = verb ?? adj; if (x) out.push({ say: `went ${x.way > 0 ? "up" : "down"}`, is: (i) => { const z = change(f, i); return z === null ? null : Math.sign(z) === x.way; }, loose: (i) => { const z = change(f, i); return z === null ? null : Math.sign(z) !== -x.way; } }); return out;
}
/** "Four of seven rose", "all four rooms", "only two", "no stall", "13 of 16 dogs". */
function howMany(q: Asked): string | null {
  const { f, c } = q; if (f.rows.length < 2 || f.shape === "cloud" || f.shape === "shares") return null; const N = f.rows.length, s = c.s, does = doing(q); if (!does.length) return null;
  const kinds = wordsOf(`${f.p.rowsAre} ${f.p.rowIs}`).filter((w) => !w.small), theirs = (rest: string) => wordsOf(rest.split(/\s+/).slice(0, 6).join(" ")).some((x) => kinds.some((k) => same(x, k)));
  const B = /\bthan\b/i.test(s) ? c.ents.filter((e) => e.of === "row" && e.at > s.search(/\bthan\b/i)).flatMap((e) => e.ks) : [], set = every(f).filter((i) => !B.includes(i)), read = set.filter((i) => does.some((d) => d.is(i) !== null)).length; let want: number | undefined, how = "", whole = 0;
  const of = new RegExp(`\\b(${SOME})\\s+(?:out\\s+)?of\\s+(?:the\\s+|our\\s+|all\\s+|its\\s+)?(${SOME})\\b(?!\\s*[%.\\d])`, "i").exec(s);
  if (of) { whole = num(of[2]) ?? 0; if (whole !== N && whole !== read && whole !== set.length) return null; want = num(of[1]); how = of[0]; }
  else {
    const all = new RegExp(`\\b(?:all|every one of|each of|both)(?:\\s+(?:the|our|of the))?(?:\\s+(${SOME}))?\\b`, "i").exec(s), ev = /\b(?:every|each)\s+([a-z-]+)/i.exec(s), no = /\b(?:no|none of(?: the)?|not one)\s+([a-z-]+)/i.exec(s), few = new RegExp(`\\b(${SOME})\\s+((?:[a-z-]+\\s+){0,3}[a-z-]+)`, "gi");
    if (all && (all[1] ? theirs(s.slice(all.index + all[0].length)) || [N, read, set.length].includes(num(all[1])!) : /both/i.test(all[0]) ? N === 2 && !c.pts.length : theirs(s.slice(all.index + all[0].length)))) { want = all[1] ? num(all[1]) : read; whole = want ?? 0; how = all[0]; }
    else if (ev && theirs(ev[1]!) && !HELD.test(s.slice(0, ev.index))) { want = read; whole = read; how = ev[0]; } else if (no && theirs(no[1]!)) { want = 0; how = no[0]; }
    else for (const x of s.matchAll(few)) { const n = num(x[1]); if (n === undefined || n > N || !theirs(x[2]!) || /\b(?:over|under|after|for|by|in|about|first|last|than|at|with|of|the|these|those|our)\s+$/i.test(s.slice(0, x.index)) || /[\d.,%£]$/.test(s.slice(0, x.index).trimEnd())) continue; want = n; how = x[0]; break; }
  }
  const bare1 = want === undefined ? new RegExp(`^\\s*,?\\s*(?:and|but|while)?\\s*(${SOME})\\s+$`, "i").exec(s.slice(0, q.d.find((x) => x.verb)?.at ?? 0)) : null; if (bare1) { want = num(bare1[1]); how = bare1[0]; }
  if (want === undefined) return null; const cut = s.indexOf(how) + how.length; if (NOT.test(s.slice(cut)) || negated(c, s.indexOf(how))) return null; if (q.own && !B.length && c.rows.length < N && !(c.rows.length > 1 && want === c.rows.length)) return null;
  const known = set.filter((i) => does.some((d) => d.is(i) !== null)), over = whole && whole === known.length ? known : set, inside = c.rows.length > 1 && !B.length && want === c.rows.length ? c.rows : over;
  const fits = does.map((d) => { const v = inside.map(d.is), a = v.filter((x) => x === true).length, z = d.loose ? inside.map(d.loose).filter((x) => x === true).length : a, gaps = v.filter((x) => x === null).length; return want! >= Math.min(a, z) && want! <= Math.max(a, z) + gaps; });
  if (fits.some(Boolean)) return null; const d = does[0]!; return `"${how.trim()}", and ${inside.map(d.is).filter((x) => x === true).length} of ${inside.length} ${d.say}`;
}

/** "Maths 1 went over the 1,500 ppm guideline", "The 36 bus only missed its timetable on school days". */
function sideOf(q: Asked): string | null {
  const { f, c, rows } = q; if (f.limit === undefined || NOT.test(c.s) || !rows.length || rows.length > 3 || rows.length >= f.rows.length && f.rows.length > 1 || !q.own && q.on.i === undefined) return null; const does = doing(q).filter((d) => /^(?:over|under) /.test(d.say)); if (does.length !== 1) return null; const d = does[0]!;
  if (rows.every((i) => none([d.is(i), d.loose ? d.loose(i) : null]))) return `${named(f, rows)} ${isnt(rows)} ${d.say}`; if (/\bonly\b/i.test(c.s) && every(f).some((i) => !rows.includes(i) && d.is(i) === true)) return `another is ${d.say} as well`; return null;
}
/** "Only vinegar did better than water", "The only one to slip": the others mustn't have. */
function apart(q: Asked): string | null {
  const { f, c, on } = q, t = /\bonly\b/i.exec(c.s); if (!t || f.shape === "cloud" || f.shape === "shares") return null; const next = c.ents.find((e) => e.of === "row" && e.at >= t.index && e.at - t.index < 12), also = next ? c.ents.find((e) => e.of === "row" && e.at >= next.end && /^\s*(?:,|and)\s*(?:the\s+)?$/i.test(c.s.slice(next.end, e.at))) : undefined, S = (next && [...next.ks, ...(also?.ks ?? [])]) ?? (on.i !== undefined && /\bthe only one\b/i.test(c.s) ? [on.i] : null); if (!S || S.length > 2 || negated(c, t.index)) return null;
  const does = doing(q); if (!does.length) return null; const bad = does.map((d) => { const mine = S.map(d.is), rest = every(f).filter((i) => !S.includes(i)).map(d.is); return mine.includes(null) ? null : mine.every(Boolean) && !rest.some((x) => x === true); }); return none(bad) ? `it isn't only ${named(f, S)}` : null;
}

/** "Visits rose from September to February", "Takings fell on every day", "The candle gained 136 g". */
function moved(q: Asked): string | null {
  const { f, c, d, rows, own } = q, w = d.filter((x) => x.verb); if (!w.length || w.some((x) => negated(c, x.at)) || /\bthan\b/i.test(c.s) && !/\bthan (?:half|a |one|two|three|doubl|twice|\d)/i.test(c.s)) return null; const x = w[0]!; if (!own && new RegExp(`\\b(?:${SOME}|some|most|many|several|few|others?|rest|either|neither|none)\\b`, "i").test(c.s.slice(0, x.at)) && q.on.i === undefined) return null; const S = own ? about(q, x.at, x.end) : rows.length && (q.k > 0 || q.on.i !== undefined || f.rows.length === 1) ? rows : every(f), all = S.length === f.rows.length && f.rows.length > 1;
  // Beside a point, a few words about something else: "Someone dropped a bowl".
  const said = wordsOf(c.s.slice(0, x.at)).filter((z) => !z.small && z.n === undefined); if (q.on.i !== undefined && said.length > 0 && !own && !said.some((z) => f.known.some((o) => same(o, z)))) return null; if (/\b(?:together|combined|in all|in total)\b/i.test(c.s) || q.lone || !own && said.length > 0 && !said.some((z) => f.subj.some((o) => same(o, z)))) return null;
  // Rows that are themselves in order, like ages: what "gained" may run down them.
  if (wide(f) > 1 && f.steps && !own && all) return null;
  if (wide(f) > 1) {
    if (f.shape === "cloud" || new Set(w.map((z) => z.way)).size > 1 || /\b(?:sharply|slightly)?\s*(?:then|before|again)\b/i.test(c.s) && w.length > 1) return null; const way = x.way, span = spanOf(q), says: (boolean | null)[] = [], step = (i: number, a: number, b: number) => { const z = change(f, i, a, b); return z === null ? null : Math.sign(z) === way; };
    // "Fell back" after a peak goes from the top.
    if (/^\s*,?\s*(?:and |but |then |and then |before )/i.test(c.s) && q.k > 0 || /\bback\b/i.test(c.s)) for (const i of S) { const v = f.V[i]!; for (let a = 1; a < v.length - 1; a++) says.push(step(i, a, v.length - 1)); }
    // "Jumps back up at site 5", and no place here is called that: some step went that way.
    if (f.shape === "lines" && !c.pts.length && /\b(?:at|in|by|from|after|before|between|around|near|next to|past|beyond|during)\s+(?:the\s+)?[a-z]/i.test(c.s.slice(x.end))) for (const i of S) for (let a = 1; a < f.V[i]!.length; a++) says.push(step(i, a - 1, a));
    // "Every year", "each month": no step the other way.
    const each = f.shape === "lines" && (/\b(?:every|each)\s+(?:single\s+)?([a-z]+)/i.exec(c.s) ?? /\b(?:steadily|throughout|always|constantly|without a break)\b/i.exec(c.s)); if (each && (!each[1] || timeWord(f, each[1])) && !/\b(?:after|since|from|until|apart from|except|but)\b/i.test(c.s.slice(each.index))) { const bad = S.filter((i) => { const v = f.V[i]!.filter((z): z is number => z !== null); return v.some((z, k) => k > 0 && Math.sign(z - v[k - 1]!) === -way); }); if (bad.length && (own || !all || bad.length > S.length / 2)) return `${named(f, bad)} went the other way at least once`; }
    if (f.shape === "pairs" && all && /\b(?:every|each|all|both)\b/i.test(c.s)) return null; for (const [a, b] of span) { for (const i of S) says.push(step(i, a, b)); const m = mean(S.map((i) => f.V[i]![a])), n = mean(S.map((i) => f.V[i]![b])); says.push(m === null || n === null ? null : Math.sign(n - m) === way); } if (none(says)) return `${all ? "they" : named(f, S)} went the other way`;
    // All of them are meant where none is named: half of them have to go that way, or their average.
    if (all && f.shape === "pairs" && !own) { const n = S.map((i) => step(i, 0, 1)).filter((z): z is boolean => z !== null), m = mean(S.map((i) => f.V[i]![0])), e = mean(S.map((i) => f.V[i]![1])); if (n.filter(Boolean).length < n.length / 2 && m !== null && e !== null && Math.sign(e - m) !== way) return "most of them went the other way"; } return null;
  }
  // One number each: its own sign, or how it stands against the rest.
  if (!own && q.on.i === undefined || S.length >= f.rows.length || new Set(w.map((z) => z.way)).size > 1) return null; if (f.signed) { const v = S.map((i) => f.V[i]![0]).filter((z): z is number => z !== null && z !== undefined); return v.length && v.every((z) => Math.sign(z) === -x.way) ? `${named(f, S)} went the other way` : null; }
  // One number each can't say what a thing itself gained. "Talk radio slowed typing" is what it did to the rest.
  if (!/^\s+(?:the |our |their |its |my )?[a-z]/i.test(c.s.slice(x.end)) || /^\s+(?:by|to|from|in|on|at|over|after|before|during|when|with|and|but|as|every|each|again|back|more|less|further|again)\b/i.test(c.s.slice(x.end))) return null;
  const v = mean(S.map((i) => f.V[i]![0])), rest = f.V.map((r) => r[0] ?? null).filter((z, k): z is number => !S.includes(k) && z !== null); if (v === null || !rest.length) return null; return none([Math.sign(v - mean(rest)!) === x.way, ...rest.map((z) => Math.sign(v - z) === x.way)]) ? `${named(f, S)} went the other way` : null;
}
const timeWord = (f: Field, w: string): boolean => /^(?:year|month|week|day|term|time|step|season|quarter|round|race|visit|session|hour|stage|half|summer|winter|census|directory|reading|extra|added)s?$/i.test(w) || meets(wordsOf(f.p.acrossName ?? ""), w);
/** From where to where: the two places named, up to the one that is, or from first to last. */
function spanOf({ f, c, on, own }: Asked): [number, number][] {
  const n = wide(f); if (f.shape === "pairs") return [[0, 1]]; const l = c.ents.filter((e) => e.of === "pt"), k = l.flatMap((e) => e.ks);
  if (l.length > 1) { const a = l[0]!.ks, b = l[1]!.ks, out: [number, number][] = a.flatMap((x) => b.flatMap((y): [number, number][] => (x === y ? [] : [[Math.min(x, y), Math.max(x, y)]]))); return out.length ? out : [[0, n - 1]]; }
  if (k.length) { const e = l[0]!, by = c.s.slice(0, e.at); return /\b(?:from|since|after)\s+(?:the\s+)?$/i.test(by) ? [[Math.min(...k), n - 1], ...(Math.min(...k) > 0 ? [[Math.min(...k) - 1, Math.min(...k)] as [number, number]] : [])] : [...k.flatMap((p): [number, number][] => (p > 0 ? [[p - 1, p], [0, p]] : [[0, n - 1], [0, 1]]))]; }
  return on.j !== undefined && !own && on.j > 0 ? [[0, on.j], [on.j - 1, on.j], [0, n - 1]] : [[0, n - 1], ...(on.j === 0 ? [[0, 1] as [number, number]] : [])];
}
/** "Talk radio slowed typing and music didn't": the one that did must have gone further that way. */
function unlike(q: Asked, before: Asked[]): string | null {
  const { f, c } = q; if (!/\b(?:did(?:n't| not)|does(?:n't| not)|held (?:steady|up|firm)|stayed (?:the same|level|flat|put|steady)|barely (?:moved|changed)|hardly (?:moved|changed))\b/i.test(c.s) || !c.rows.length) return null; const was = [...before].reverse().find((b) => b.own && b.d.some((x) => x.verb)); if (!was || was.rows.some((i) => c.rows.includes(i)) || negated(was.c, was.d.find((x) => x.verb)!.at)) return null;
  const way = was.d.find((x) => x.verb)!.way, D = (l: number[]) => mean(l.map((i) => (wide(f) > 1 ? change(f, i) : f.V[i]![0]))), a = D(was.c.rows), b = D(c.rows); return a !== null && b !== null && way * (a - b) < 0 ? `${named(f, c.rows)} did so more than ${named(f, was.c.rows)}` : null;
}

const FOLD: [RegExp, number][] = [[/\bhalv(?:ed|es)\b|\bby half\b|\bhalf (?:as|the)\b/i, 0.5], [/\bdoubl(?:ed|es)\b|\btwice (?:as|the)\b|\btwo times\b|\bdouble the\b/i, 2], [/\btrebl(?:ed|es)\b|\btripl(?:ed|es)\b|\bthree times\b/i, 3], [/\bquadrupled\b|\bfour times\b/i, 4], [/\bfive times\b/i, 5], [/\bsix times\b/i, 6], [/\bten times\b/i, 10]];
const PART: [RegExp, number, number][] = [[/\bthree quarters\b/i, 75, 7], [/\btwo thirds\b/i, 66.7, 6], [/\bhalf\b/i, 50, 5], [/\ba third\b|\bone third\b/i, 33.3, 5], [/\ba quarter\b|\bone quarter\b/i, 25, 5], [/\ba fifth\b/i, 20, 4], [/\ba tenth\b/i, 10, 3]];
/** "Membership doubled", "warmed twice as much as copper", "Two in three people aged 18 to 34". */
function times(q: Asked): string | null {
  const { f, c, rows, own, on } = q, s = c.s;
  if (f.shape === "shares") {
    const i = c.rows.length === 1 ? c.rows[0]! : !own && rows.length === 1 && (on.i !== undefined || q.k > 0) ? rows[0]! : -1, v = i < 0 ? null : f.V[i]![0]; if (v === null || v === undefined) return null; const inM = new RegExp(`(?<![\\d.,])(${SOME})\\s+(?:in|out of|of)\\s+(?:every\\s+)?(${SOME})(?![\\d.,]*\\d)\\b`, "i").exec(s), a = num(inM?.[1]), b = num(inM?.[2]);
    if (a !== undefined && b !== undefined && b > 1 && b < 11 && a < b && b !== f.P![i]![1]) { const w = (100 * a) / b; return Math.abs(v - w) > (NOT.test(s) || /\babout|\bnearly|\baround/i.test(s) ? 12 : 8) ? `${f.rows[i]} is ${v.toFixed(0)}%, and "${inM![0]}" is ${w.toFixed(0)}%` : null; }
    const part = PART.map(([re, x, tol]) => ({ at: re.exec(s), x, tol })).find((x) => x.at); if (part && !/\b(?:as|the (?:share|rate|number)|times)\b/i.test(s.slice(part.at!.index))) { const by = s.slice(0, part.at!.index), more = /\b(?:more than|over|above|at least|well over|just over)\s+$/i.test(by), less = /\b(?:less than|fewer than|under|below|just under|nearly|almost|not)\s+$/i.test(by); return (more ? v <= part.x - 0.5 || v > part.x + 30 : less ? v >= part.x + 0.5 : Math.abs(v - part.x) > part.tol) ? `${f.rows[i]} is ${v.toFixed(0)}%` : null; }
    return /^\s*(?:only\s+)?most\s+(?!of all|often)/i.test(s) && v < 49.5 ? `${f.rows[i]} is ${v.toFixed(0)}%, not most` : null;
  }
  const t = FOLD.map(([re, x]) => ({ at: re.exec(s), x })).find((x) => x.at); if (!t || f.shape === "cloud" || f.signed) return null; const at = t.at!.index, end = at + t.at![0].length, after = s.slice(end), says: (boolean | null)[] = [], turn = /^(?:halv|doubl(?:ed|es)|trebl|tripl|quadr|by half)/i.test(t.at![0]); if (NOT.test(s.slice(0, at).replace(/\b(?:nearly|almost)\s*$/i, ""))) return null;
  // "Passed the limit three times", "twice the 0.66 s at 1 kHz", "half the job": how often, or of something else.
  const noun = nounAt(` ${after.replace(/^\s*(?:as|the)?\s*/i, "")}`, 0); if (/^\s*(?:as\s+|the\s+)?[£$]?\d/.test(after) || noun && /^(?:mean|average|total|time|rate|price|way|job|work|battle|story)$/i.test(noun) && /\bthe$/i.test(t.at![0]) || /\btimes$/i.test(t.at![0]) && !/^\s+(?:as|the|more|less|faster|slower|bigger|smaller|higher|lower|longer|[a-z]+er)\b/i.test(after) || /\b(?:as|the)$/i.test(t.at![0]) && noun && !meets(f.known, noun) && (!own || meets(f.others, noun)) && !/^(?:much|many|long|far|fast|high|big|well|hot|warm|likely|often|tall|heavy|strong|good|size|number|rate|amount)$/i.test(noun) || LINE.test(after) && f.limit === undefined) return null;
  const fit = (a: number | null | undefined, b: number | null | undefined) => { if (a === null || b === null || a === undefined || b === undefined || a <= 0 || b <= 0) return null; const up = !turn && /\b(?:less|fewer|lower|smaller|shorter|cheaper|faster|quicker|cooler|quieter|lighter)\b/i.test(after) ? null : t.x > 1; return timesFit(s, at, t.x, b / a) && (up === null || (up ? b > a : b < a)); };
  if (LINE.test(after) && f.limit !== undefined) { const S = own ? c.rows : rows; for (const i of S) for (const v of f.V[i]!) says.push(fit(f.limit, v)); return none(says) ? `${named(f, S)} isn't "${t.at![0]}" ${f.limit}` : null; }
  const A = c.ents.filter((e) => e.of === "row" && e.end <= at).at(-1)?.ks ?? [], B = c.ents.filter((e) => e.of === "row" && e.at >= end)[0]?.ks ?? [], X = c.ents.filter((e) => e.of === "pt"), cols = c.pts.length ? c.pts : f.V[0]!.map((_, j) => j), over = (S: number[], j: number) => mean(S.map((i) => f.V[i]![j]));
  // "Twice as many girls as boys": two places, in the row that is meant.
  if (!turn && X.length && wide(f) > 1) { const inn = X.filter((e) => e.at >= end), a = inn.length > 1 ? inn[0]!.ks : X.filter((e) => e.end <= at).at(-1)?.ks ?? (on.j !== undefined ? [on.j] : undefined), b = inn.at(-1)?.ks; if (a && b && !a.some((j) => b.includes(j))) { const S = own ? c.rows : rows.length ? rows : every(f); for (const i of S) says.push(fit(mean(b.map((j) => f.V[i]![j])), mean(a.map((j) => f.V[i]![j])))); says.push(fit(mean(S.flatMap((i) => b.map((j) => f.V[i]![j]))), mean(S.flatMap((i) => a.map((j) => f.V[i]![j]))))); return none(says) ? `"${t.at![0]}", and it isn't` : null; } }
  if (!turn && A.length && (B.length || A.length < f.rows.length)) {
    const rest = B.length ? B : every(f).filter((i) => !A.includes(i)); if (A.some((i) => rest.includes(i)) || !/\b(?:as|the)$/i.test(t.at![0]) && !/^\s*(?:as|the|more|less|[a-z]+er)\b/i.test(after)) return null;
    for (const j of cols) { says.push(fit(over(rest, j), over(A, j))); if (B.length > 1 || !B.length) for (const b of rest) says.push(fit(f.V[b]![j], over(A, j))); } says.push(fit(mean(cols.map((j) => over(rest, j))), mean(cols.map((j) => over(A, j))))); if (wide(f) > 1) { const d = (S: number[]) => { const x = mean(S.map((i) => change(f, i))); return x === null ? null : Math.abs(x); }; says.push(fit(d(rest), d(A))); }
    return none(says) ? `${named(f, A)} ${isnt(A)} "${t.at![0]}" ${B.length ? named(f, B) : "the rest"}` : null;
  }
  if (wide(f) < 2) { if (!turn || A.length !== 1 && on.i === undefined) return null; const i = A[0] ?? on.i!; for (const k of every(f)) if (k !== i) says.push(fit(f.V[k]![0], f.V[i]![0])); return none(says) ? `${f.rows[i]} isn't "${t.at![0]}" any of the others` : null; }
  if (/\b(?:as|the)$/i.test(t.at![0]) && !turn || /\b(?:every|each)\b/i.test(s)) return null; const S = own ? about(q, at, end) : rows.length && (q.k > 0 || on.i !== undefined || f.rows.length === 1) ? rows : every(f), span = f.shape === "pairs" ? ([[0, 1]] as [number, number][]) : [...spanOf(q), ...c.pts.map((p) => [0, p] as [number, number])];
  for (const [a, b] of span) { for (const i of S) says.push(fit(f.V[i]![a], f.V[i]![b])); says.push(fit(over(S, a), over(S, b))); } if (!c.pts.length && f.shape === "lines") for (const i of S) { const v = f.V[i]!.filter((x): x is number => x !== null && x > 0); says.push(v.length > 1 ? timesFit(s, at, t.x, Math.max(...v) / Math.min(...v)) && (!turn || Math.sign(v.at(-1)! - v[0]!) === (t.x > 1 ? 1 : -1)) : null); }
  return none(says) ? `"${t.at![0]}", and ${S.length === 1 ? f.rows[S[0]!] : "they"} didn't` : null;
}

/** "Tarrowgate overtook Hobbin from FY2023". */
function passed({ f, c }: Asked): string | null {
  const t = /\b(?:overtook|overtakes?|passed|went past|pulled ahead of|moved ahead of|caught)\b/i.exec(c.s); if (!t || f.shape !== "lines" || NOT.test(c.s)) return null; const A = c.ents.filter((e) => e.of === "row" && e.end <= t.index).flatMap((e) => e.ks), B = c.ents.filter((e) => e.of === "row" && e.at >= t.index).flatMap((e) => e.ks); if (A.length !== 1 || B.length !== 1) return null;
  const a = f.V[A[0]!]!, b = f.V[B[0]!]!, ahead = a.map((x, j) => (x === null || b[j] === null || b[j] === undefined ? null : Math.sign(x - b[j]!))), cross = ahead.flatMap((s, j) => { const was = ahead.slice(0, j).filter((x) => x !== null && x !== 0).at(-1); return s && was && s !== was ? [{ j, way: s }] : []; }), low = f.sort === "time" || f.sort === "cost" || f.sort === "place"; return cross.some((x) => (low || x.way > 0) && (!c.pts.length || c.pts.includes(x.j))) ? null : `${f.rows[A[0]!]} didn't pass ${f.rows[B[0]!]} there`;
}
/** "Power peaked at 60 degrees", "It won the last race", "back to normal five minutes later". */
function peak(q: Asked): string | null {
  const { f, c, rows } = q, P = c.pts.length ? c.pts : q.on.j !== undefined && !q.own ? [q.on.j] : [], S = rows.length ? rows : every(f); if (NOT.test(c.s) || f.shape === "cloud" || /\b(?:together|combined)\b/i.test(c.s)) return null;
  const won = f.sort === "place" ? /\b(?:won|came first|finished first|came top)\b/i.exec(c.s) : null; if (won && S.length === 1) { const v = (P.length ? P : f.V[0]!.map((_, j) => j)).map((j) => f.V[S[0]!]![j]).filter((x) => x !== null); return v.length && !v.includes(1) ? `${f.rows[S[0]!]} didn't come first there` : null; }
  if (!P.length || f.shape !== "lines" && f.shape !== "pairs") return null; const back = /\bback (?:to|where|at)\b.{0,12}\b(?:normal|start(?:ed)?|began|baseline|resting|before|usual)\b/i.exec(c.s); if (back) { const far = S.map((i) => { const v = f.V[i]!, l = v.filter((x): x is number => x !== null), a = v[0], b = v[P.at(-1)!]; return a === null || a === undefined || b === null || b === undefined ? null : Math.abs(b - a) <= 0.12 * (Math.max(...l) - Math.min(...l) || 1); }); return none(far) ? `it wasn't back at ${f.pts[P.at(-1)!]}` : null; }
  const t = /\b(?:peaked|peaks?|topped out|bottomed out|hit (?:a|its) (?:high|low))\b/i.exec(c.s); if (!t || P.length > 3) return null; const way = /bottom|low/i.test(t[0]) ? -1 : 1; return none(S.flatMap((i) => P.map((j) => isEnd(f.V[i]!, j, way)))) ? `it didn't peak at ${list(P.map((j) => f.pts[j]!))}` : null;
}

const sameUnit = (a?: string, b?: string): boolean => plainUnit(a) === plainUnit(b) || /^(?:deg|°$)/i.test(a ?? "") && /°/.test(b ?? "");
const plainUnit = (u?: string): string | undefined => (u ? measured(`x, ${u}`).unit ?? u : undefined);
/** Whose number it is: "Lavender drew the most bees, 27 in ten minutes", when 27 is borage's. */
function belongs(q: Asked): string | null {
  const { f, c, rows, own } = q, s = c.s, ranks = f.sort === "place" ? [...s.matchAll(/(?<![\d.])(\d{1,3})(?:st|nd|rd|th)\b/g)].map((x): Written => ({ v: Number(x[1]), dp: 0, text: x[0], at: x.index, end: x.index + x[0].length })) : [], nums = [...written(s).filter((w) => /\d/.test(w.text)), ...ranks].sort((a, b) => a.at - b.at); if (!nums.length || f.shape === "cloud") return null;
  const cells = f.p.rows.flatMap((r, i) => r.cells.flatMap((x, j) => (x ? [{ i, j, v: Math.abs(x.v), dp: x.dp }] : []))), is = (w: Written, x: { v: number; dp: number }) => close(Math.abs(w.v), x.v) || w.dp < x.dp && Math.abs(w.v) >= 10 && close(Math.abs(w.v), Number(x.v.toFixed(w.dp))), taken = new Set<Ent>();
  const mixed = nums.some((w) => w.unit && f.unit && !sameUnit(w.unit, f.unit) && !/^(?:s|min|minutes?|hours?|days?|weeks?|months?|years?|%)$/i.test(w.unit));
  for (const [n, w] of nums.entries()) {
    if (mixed && !w.unit) continue; const pct = f.shape === "shares" && w.unit === "%", mine = pct ? f.V.flatMap((r, i) => (r[0] !== null && r[0] !== undefined && Math.abs(r[0] - w.v) < 0.51 ? [{ i, j: 0 }] : [])) : cells.filter((x) => is(w, x)); if (!mine.length || f.limit !== undefined && close(w.v, f.limit) || w.unit && f.unit && !pct && !sameUnit(w.unit, f.unit) && w.unit !== f.p.unit) continue;
    const lo = n ? nums[n - 1]!.end : 0, hi = nums[n + 1]?.at ?? s.length, l = c.ents.filter((e) => !taken.has(e)), after = (of: "row" | "pt") => l.find((e) => e.of === of && e.at >= w.end && e.at < hi && (/^[^,;]{0,22}\b(?:for|in|on|at|by|with|from|before|after)\s+(?:the\s+)?$/i.test(s.slice(w.end, e.at)) || /^\s*$/.test(s.slice(w.end, e.at)) && LEADS.test(q.m.raw.slice(c.at + e.at))) && !/\b(?:than|as)\b/i.test(s.slice(w.end, e.at))), R = after("row"), P0 = after("pt"), P1 = P0 && l.find((e) => e.of === "pt" && e.at >= P0.end && e.at < hi && e.at - P0.end < 8), P = P0 && P1 ? { ...P0, ks: [...new Set([...P0.ks, ...P1.ks])] } : P0, pre = [...new Set(l.filter((e) => e.of === "row" && e.end <= w.at && e.end > lo).flatMap((e) => e.ks))];
    // A bare small number could be anything: "20 people", "6 weeks", "10 minutes".
    const unit = w.unit !== undefined && (sameUnit(w.unit, f.unit) || w.unit === f.p.unit), said = unit || pct || w.dp > 0 || ranks.includes(w) || Math.abs(w.v) >= 100 || /\b(?:at|to|from|scored|gained|averaged|only|just|with)\s*$/i.test(s.slice(0, w.at)) && !/^\s*[a-z]/i.test(s.slice(w.end)) || /^\s*,?\s*$/.test(s.slice(0, w.at)) && !/^\s*(?:years?|weeks?|days?|months?|minutes?|hours?|people|pupils|students|dogs|participants)\b/i.test(s.slice(w.end)); if (!said) continue;
    const against = /\b(?:against|than|compared (?:with|to)|versus|vs\.?|instead of|not|rather than|from|and|or|of)\s+(?:about |just |only )?$/i.test(s.slice(0, w.at)) || n > 0 && /\bto\s+(?:about |just |only )?$/i.test(s.slice(0, w.at)) && /\bfrom\b/i.test(s.slice(0, nums[n - 1]!.at)), T = R?.ks ?? (against ? null : pre.length ? pre : n === 0 && !own && q.met && rows.length ? rows : null);
    if (R) taken.add(R); if (P) taken.add(P);
    if (T && T.length < Math.max(3, f.rows.length) && !mine.some((x) => T.includes(x.i))) return `${w.text} is ${list([...new Set(mine.map((x) => f.rows[x.i]!))].slice(0, 3))}'s, not ${named(f, T)}'s`;
    if (P && wide(f) > 1 && P.ks.length < f.pts.length) { const who = T ?? (f.rows.length === 1 ? [0] : null), here = who ? mine.filter((x) => who.includes(x.i)) : mine; if (here.length && !here.some((x) => P.ks.includes(x.j))) return `${w.text} is the number for ${list([...new Set(here.map((x) => f.pts[x.j]!))].slice(0, 3))}, not ${list(P.ks.map((j) => f.pts[j]!))}`; }
  }
  // "Dropped from £79 to £52": the first comes first, and the way the word says.
  for (let n = 0; n + 1 < nums.length; n++) {
    const a = nums[n]!, b = nums[n + 1]!; if (wide(f) < 2 || !/\bfrom\s+(?:about |just |only )?$/i.test(s.slice(0, a.at)) || !/^[^.;]{0,34}\bto\s+(?:about |just |only )?$/i.test(s.slice(a.end, b.at)) || close(a.v, b.v)) continue;
    const A = cells.filter((x) => is(a, x)), B = cells.filter((x) => is(b, x)), both = A.flatMap((x) => B.filter((y) => y.i === x.i && y.j !== x.j).map((y) => ({ i: x.i, up: y.j > x.j }))), pairs = both.filter((x) => !rows.length || rows.includes(x.i)); if (both.length && !pairs.length && ![...A, ...B].some((x) => rows.includes(x.i))) return `${a.text} to ${b.text} is ${f.rows[both[0]!.i]}'s, not ${named(f, rows)}'s`; if (pairs.length && !pairs.some((x) => x.up)) return `it went from ${b.text} to ${a.text}`; const d = q.d.filter((x) => x.verb).at(0); if (pairs.length && d && !negated(c, d.at) && Math.sign(b.v - a.v) === -d.way) return `${a.text} to ${b.text} is the other way`;
  }
  // "3 of 20, down from 14", when 14 is what came after.
  const ago = nums.length > 1 && f.shape !== "lines" && wide(f) < 2 && inTime(f) ? nums.findIndex((w) => /\b(?:up|down) from\s+(?:about |just |only )?$/i.test(s.slice(0, w.at))) : -1, prior = k1(q); if (ago >= 0 || prior) { const w = prior?.w ?? nums[ago]!, now = prior?.now ?? nums[0]!, at = (x: Written) => cells.filter((y) => y.j === 0 && is(x, y)).map((y) => y.i), A = at(now), B = at(w); if (A.length && B.length && Math.max(...A) < Math.min(...B)) return `it went from ${now.text} to ${w.text}`; }
  return null;
}
/** Rows that stand in the order of time: before and after, or years. */
const inTime = (f: Field): boolean => f.rows.length === 2 && /^(?:before|pre|old|first|baseline)\b/i.test(f.rows[0]!) && /^(?:after|post|new|second|since|with)\b/i.test(f.rows[1]!) || f.rows.every((r) => /^(?:1[5-9]|20)\d\d$/.test(r.trim()));
/** "…, down from 14": a part of the sentence that only says where it came from. */
function k1({ f, m, c }: Asked): { w: Written; now: Written } | null { const x = wide(f) < 2 && inTime(f) ? /^\s*,?\s*(?:up|down) from\s+/i.exec(c.s) : null; if (!x) return null; const w = written(c.s).find((y) => y.at >= x[0].length - 1), now = written(m.s.slice(0, c.at)).filter((y) => /\d/.test(y.text) || y.v > 0)[0]; return w && now ? { w, now } : null; }

/* ---------------- the whole sentence ---------------- */

const order = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return l.map((v) => (s.indexOf(v) + s.lastIndexOf(v)) / 2); };
/** How far two lists go together, by their order: 1 is all the way, -1 is exactly the other way. */
export function rho(a: number[], b: number[]): number { const x = order(a), y = order(b), mx = mean(x)!, my = mean(y)!; let n = 0, p = 0, q = 0; x.forEach((v, i) => { n += (v - mx) * (y[i]! - my); p += (v - mx) ** 2; q += (y[i]! - my) ** 2; }); return p && q ? n / Math.sqrt(p * q) : 0; }
const GRADED = "more|less|fewer|higher|lower|stronger|weaker|longer|shorter|bigger|smaller|deeper|extra|added|older|younger|thicker|thinner|hotter|colder|warmer|cooler|heavier|lighter|faster|slower|closer|further";
/** Steps of one thing: "Shorter rest slowed sprints", "Heart rate fell with each stronger dose", "Each extra layer kept it hotter". */
function stepwise(f: Field, m: Masked): string | null {
  const at = f.shape === "lines" && f.p.across.every((a) => a.at !== undefined) ? f.p.across.map((a) => a.at!) : null, named1 = m.ents.filter((e) => e.of === "row").flatMap((e) => e.ks), row = f.rows.length === 1 ? 0 : named1.length === 1 ? named1[0]! : -1;
  if (!(at && row >= 0) && (!f.steps || f.shape !== "dots" && f.shape !== "shares" || named1.length) || NOT.test(m.s) || MIGHT.test(m.s) || /\bcould\b/i.test(m.s) || m.ents.some((e) => e.of === "pt") || /\bthan\b|\buntil\b|\bup to\b|\bbut\b/i.test(m.s)) return null; const V = (at && row >= 0 ? f.V[row]!.map((v, j) => [at[j]!, v] as const) : f.V.map((r, i) => [f.steps![i]!, r[0]] as const)).filter((x): x is readonly [number, number] => x[1] !== null && x[1] !== undefined), r = rho(V.map((x) => x[0]), V.map((x) => x[1])); if (Math.abs(r) < 0.6) return null; const s = m.s.split(",")[0]!;
  const x = new RegExp(`\\bwith\\s+(?:(?:each|every)\\s+)?(${GRADED})\\b`, "i").exec(s) ?? new RegExp(`^\\s*(?:each|every)\\s+(${GRADED})\\b`, "i").exec(s) ?? new RegExp(`^\\s*(${GRADED})\\b`, "i").exec(s) ?? /^\s*(?:the )?(more|longer|bigger|higher|stronger)\b/i.exec(s); if (!x) return null; const up = /^(?:less|fewer|lower|weaker|shorter|smaller|younger|thinner|colder|cooler|lighter|slower|closer)$/i.test(x[1]!) ? -1 : 1;
  const rest = `${s.slice(0, x.index)}${" ".repeat(x[0].length)}${s.slice(x.index + x[0].length)}`, d = dirs(f, rest), verb = d.find((q) => q.verb), way = verb ? verb.way * (d.some((q) => /^less$/i.test(q.word)) ? -1 : 1) : d.length === 1 ? d[0]!.way : 0; return way && Math.sign(r) !== up * way ? "the steps go the other way" : null;
}
/** Two things measured on each: "Towns further from the sea had colder nights". */
function together(f: Field, m: Masked): string | null {
  const s = m.raw; if (NOT.test(s) || /\bthan\b/i.test(s) || m.ents.some((e) => e.of === "row")) return null; const pts = f.V.filter((r): r is number[] => r[0] !== null && r[1] !== null && r[1] !== undefined), r = rho(pts.map((x) => x[0]!), pts.map((x) => x[1]!)); if (pts.length < 4 || Math.abs(r) < 0.35) return null;
  const side = (j: number): Field => { const n = f.pts[j]!, u = measured(n); return { ...f, unit: u.unit ?? u.tail, sort: fieldSort(u.unit ?? u.tail, u.name || n), count: !(u.unit ?? u.tail), sense: 0, known: wordsOf(n).filter((w) => !w.small) }; }, X = side(0), Y = side(1), seen = [...dirs(X, s).map((d) => ({ ...d, of: 0 })), ...dirs(Y, s).map((d) => ({ ...d, of: 1 }))], at = [...new Set(seen.map((d) => d.at))].sort((a, b) => a - b); if (at.length !== 2) return null;
  // Each word goes to the measure whose words stand beside it.
  const near = (d: { end: number }, F: Field) => (meets(F.known, nounAt(s, d.end) ?? "") || meets(F.known, s.slice(d.end, d.end + 26)) ? 1 : 0), P = seen.filter((d) => d.at === at[0]), Q = seen.filter((d) => d.at === at[1]), both = ([[0, 1], [1, 0]] as const).flatMap(([a, b]) => { const p = P.find((d) => d.of === a), q = Q.find((d) => d.of === b); return p && q ? [{ sign: p.way * q.way, fit: near(p, a ? Y : X) + near(q, b ? Y : X) }] : []; }); if (!both.length) return null;
  const sign = new Set(both.map((z) => z.sign)).size === 1 ? both[0]!.sign : both.sort((u, v) => v.fit - u.fit)[0]!.sign; return Math.sign(r) === sign ? null : `the two go ${r > 0 ? "up together" : "opposite ways"}`;
}

/** What came before what: "The ruling came before the fire". */
function outOfOrder(f: Field, m: Masked): string | null {
  if (NOT.test(m.s)) return null; const d = (i: number) => f.V[i]![0], year = (v: number) => new Date(v * 864e5).getUTCFullYear(), t = /\b(before|after|followed|led to|preceded|earlier than|later than|until)\b/i.exec(m.s);
  if (t) { const A = m.ents.filter((e) => e.end <= t.index).at(-1)?.ks ?? [], B = m.ents.find((e) => e.at >= t.index)?.ks ?? [], word = t[1]!.toLowerCase(), way = /^(?:before|led to|preceded|earlier than|until)$/.test(word) ? -1 : 1; if (A.length && B.length && !A.some((i) => B.includes(i)) && !A.some((i) => B.some((k) => { const a = d(i), b = d(k); return a === null || b === null || a === undefined || b === undefined || Math.sign(a - b) !== -way; }))) return `${f.rows[A[0]!]} didn't come ${word} ${f.rows[B[0]!]}`; }
  for (const e of m.s.matchAll(/\b(first|earliest|last|latest)\b/gi)) { const who = m.ents.filter((x) => x.end <= e.index).at(-1); if (!who || who.ks.length !== 1 || !/\b(?:came|happened|was|were)\s+(?:the\s+)?$/i.test(m.s.slice(0, e.index)) || !/^\s*(?:of all|$)/i.test(m.s.slice(e.index + e[0].length))) continue; if (isEnd(col(f, 0), who.ks[0]!, /first|earliest/i.test(e[1]!) ? -1 : 1) === false) return `${f.rows[who.ks[0]!]} wasn't the ${e[1]!.toLowerCase()}`; }
  // A year right beside an event has to be its own: "the 1882 fire", "the election of 1883".
  for (const y of m.s.matchAll(/(?<![\d,.])(1[0-9]\d\d|20\d\d)(?![\d,])/g)) { const v = Number(y[1]), own = f.V.some((r) => r[0] !== null && r[0] !== undefined && year(r[0]) === v), next = m.ents.find((e) => e.at >= y.index && /^\s*$/.test(m.s.slice(y.index + 4, e.at))), prev = m.ents.filter((e) => e.end <= y.index).at(-1), who = next ?? (prev && /^\s*(?:of|in|,|\()?\s*$/i.test(m.s.slice(prev.end, y.index)) ? prev : undefined); if (own && who && !who.ks.some((i) => { const x = d(i); return x === null || x === undefined || year(x) === v; })) return `${f.rows[who.ks[0]!]} wasn't in ${v}`; }
  const gap = new RegExp(`\\b(${SOME}|[a-z]+-[a-z]+)\\s+years?\\b`, "i").exec(m.s); if (gap && m.ents.length === 2) { const n = written(gap[1]!)[0]?.v, l = m.ents[0]!.ks.flatMap((a) => m.ents[1]!.ks.map((b) => [d(a), d(b)] as const)).filter((x): x is readonly [number, number] => x[0] !== null && x[1] !== null && x[0] !== undefined && x[1] !== undefined).map(([a, b]) => Math.abs(year(a) - year(b))); if (n !== undefined && l.length && l.every((x) => Math.abs(x - n) > 1)) return `they are ${l[0]} years apart`; } return null;
}
