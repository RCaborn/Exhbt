import type { F } from "./facts";
import type { Settled } from "./card";
import { about, grouped, marksOf, moves, stems, type At } from "./claims";
import { colOf, tableOf } from "./choose";
import { levelOf } from "./lines";
import { has, numeric, type Col, type Table } from "./table";
import { plainName } from "./num";
import { kindOf, waysOf } from "./ways";

/**
 * What a sentence says that no single marked number can settle: how two columns run together, how many
 * rows went one way or passed a limit, and a word about another column of the same table. Each is worked
 * out from the rows. `null` always means the rows can't say.
 */
const NUM: Record<string, number> = { no: 0, none: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
const num = (w?: string) => (w === undefined ? undefined : NUM[w.toLowerCase()] ?? (/^\d/.test(w) ? Number(w.replace(/,/g, "")) : undefined));
const rowsOf = (t: Table, ...cs: (Col | undefined)[]) => Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] === 1 && cs.every((c) => !c || has(c, i)));

/** "Paint dries faster in warmer air": one word belongs to the bottom scale and one to the side, and the rows say whether the two go together that way. */
export function across(m: Settled, s: string, at: At): string | true | null {
  if (!at) return null;
  const t = tableOf(m, at.v.table)!, x = colOf(t, at.v.x), y = colOf(t, at.v.y[0]); if (!x || !y || !numeric(x) || !numeric(y) || !x.num || !y.num || x.type === "date" || x.type === "order") return null;
  const kx = kindOf(x.unit, x.name), ky = kindOf(y.unit, y.name); if (!kx || !ky || kx === ky) return null;
  const X = waysOf(s, kx), Y = waysOf(s, ky).filter((q) => !X.some((p) => p.at === q.at)), a = new Set(X.map((q) => q.way)), b = new Set(Y.map((q) => q.way)); if (a.size !== 1 || b.size !== 1) return null;
  const is = rowsOf(t, x, y).filter((i) => at.v.only.every((c) => c.op !== "=" || (colOf(t, c.col)?.levels ? colOf(t, c.col)!.levels![colOf(t, c.col)!.lv![i]!] : colOf(t, c.col)?.raw[i]) === c.value)); if (is.length < 4) return null;
  const mx = is.reduce((p, i) => p + x.num![i]!, 0) / is.length, my = is.reduce((p, i) => p + y.num![i]!, 0) / is.length; let xy = 0, xx = 0, yy = 0; for (const i of is) { const p = x.num[i]! - mx, q = y.num[i]! - my; xy += p * q; xx += p * p; yy += q * q; }
  const r = xy / Math.sqrt(xx * yy); if (!Number.isFinite(r) || Math.abs(r) < Math.max(0.25, 2 / Math.sqrt(is.length + 2))) return `"${Y[0]!.word}", and the rows don't show it`;
  return Math.sign(r) * X[0]!.way === Y[0]!.way ? true : `"${Y[0]!.word}" where it is ${X[0]!.word}, and the rows go the other way`;
}

const OVER = /\b(?:over|above|past|exceed\w*|beyond|broke|breaks?|breaking|(?:more|longer|higher|louder|heavier|hotter|dearer|greater|larger) than)\b/i, UNDER = /\b(?:under|below|within|inside|(?:less|shorter|lower|quieter|lighter|cooler|cheaper|smaller) than|short of|miss(?:es|ed|ing)?)\b/i, LINE = /\b(?:limit|target|threshold|goal|standard|pass mark|benchmark|minimum|maximum|guideline|line)s?\b/i, MEETS = /\b(?:pass(?:es|ed)?|me[e]?ts?|fail(?:s|ed)?|miss(?:es|ed)?|safe|healthy|clear(?:s|ed)?|reach(?:es|ed)?|hit)\b/i;
type Tally = { n: number; counts: number[]; names: string[] };
/** How many of the things drawn do what the sentence says, one row a thing: went up or down from first to last, or stand over or under the line. */
export function tally(m: Settled, s: string, at: At): Tally | null {
  if (!at) return null;
  const { v, f } = at, t = tableOf(m, v.table)!, ys = v.y.map((n) => colOf(t, n)).filter((c): c is Col => !!c?.num); if (!ys.length || (!v.small && !t.turned)) return null;
  const thing = colOf(t, t.turned?.thing ?? v.by) ?? t.cols.find((c) => c.type === "label"), name = (i: number) => (thing?.levels ? thing.levels[thing.lv![i]!] : thing?.raw[i]) ?? "", y = ys[0]!, when = v.small === "run" ? colOf(t, v.x) : undefined;
  const got: { name: string; first?: number; last: number }[] = [];
  if (t.turned || (when && thing && v.by)) for (const n of new Set(rowsOf(t, y).map(name))) { const is = rowsOf(t, y, when).filter((i) => name(i) === n).sort((a, b) => when!.num![a]! - when!.num![b]!); if (is.length) got.push({ name: n, ...(is.length > 1 ? { first: y.num![is[0]!]! } : {}), last: y.num![is.at(-1)!]! }); }
  else if (v.small === "pair" && ys.length === 2) for (const i of rowsOf(t, ...ys)) got.push({ name: name(i), first: ys[0]!.num![i]!, last: ys[1]!.num![i]! });
  else for (const i of rowsOf(t, y)) got.push({ name: v.small === "run" && !thing ? "" : name(i), last: y.num![i]! });
  if (got.length < 2) return null;
  const put = (...tests: ((q: (typeof got)[number]) => boolean)[]): Tally => { const hits = tests.map((q) => got.filter(q)); return { n: got.length, counts: hits.map((h) => h.length), names: hits.length === 1 ? hits[0]!.map((h) => h.name) : [] }; };
  const line = levelOf(m, v, f), aim = line?.kind === "aim" ? line.value : undefined;
  if (aim !== undefined && (LINE.test(s) || MEETS.test(s))) {
    // "Fewer than half meet it" and "two still miss it" can stand on either side, whichever side is good.
    if (LINE.test(s) && OVER.test(s) && !UNDER.test(s)) return put((q) => q.last > aim); if (LINE.test(s) && /\b(?:under|below|within|inside)\b/i.test(s) && !OVER.test(s)) return put((q) => q.last <= aim);
    return put((q) => q.last > aim, (q) => q.last < aim, (q) => q.last >= aim, (q) => q.last <= aim);
  }
  const ways = new Set([...moves(s, y.unit), ...waysOf(s, kindOf(y.unit, y.name))].map((q) => q.way)); if (ways.size !== 1) return null;
  const way = [...ways][0]!;
  if (got.every((q) => q.first !== undefined)) return put((q) => Math.sign(q.last - q.first!) === way);
  // A column that is itself the change says which way each went by its sign.
  if (/\b(?:change|difference|gain|growth|rise)\b/i.test(y.name.replace(/_/g, " ")) || got.some((q) => q.last < 0)) return put((q) => Math.sign(q.last) === way);
  return null;
}
/** "Four of five branches", "all four rooms", "only two ponds": the count the rows give, or null when they can't say. */
export function counted(m: Settled, raw: string, at: At): { ok: boolean; text: string } | null {
  if (!at) return null;
  const s = raw.replace(/\{([FS]\d+)\}(?: of \d+(?= of\b))?/g, (all, id: string) => { const f = m.facts.find((q) => q.id === id), q = f ? undefined : m.sid(id); return f?.kind === "count" ? String(f.value) : q && q.of !== undefined ? String(q.value) : all; });
  const t = tableOf(m, at.v.table)!, nouns = [...stems(`${t.rowName} ${plainName(t.turned?.thing ?? at.v.by ?? "")}`)], W = "(no|none|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|\\d+)", N = nouns.length ? `(?:${nouns.map((w) => w.slice(0, 5)).join("|")})\\w*` : "\u0000";
  // The rest of a sentence after a second statement, "; the workshop still misses it", is counted by itself.
  for (const part of s.split(/;|,? \b(?:but(?! (?:one|two|three|for)\b)|while|whereas)\b/i)) {
    const of = new RegExp(`\\b${W} (?:out )?of (?:the |my |our |all )?${W}\\b`, "i").exec(part), all = new RegExp(`\\b(?:all|every one of)(?: of)?(?: the| my| our)? ${W}\\b|\\b(?:every|each) ${N}(?! (?:but|except))|\\ball (?:the |my |our )?${N}`, "i").exec(part), but = new RegExp(`\\b(?:every ${N}|all) (?:but|except(?: for)?) ${W}\\b`, "i").exec(part), none = new RegExp(`\\b(?:none of(?: the| my)?(?: ${W})?|no ${N})\\b`, "i").exec(part), some = new RegExp(`(?<!\\b(?:of|the last|the first|the|than) (?:the |my |our |all )?)\\b(?:only |just )?${W} (?:\\w+ )?${N}`, "i").exec(part), hit = of ?? but ?? none ?? all ?? some; if (!hit) continue;
    const q = tally(m, part, at); if (!q) continue;
    const b = of ? num(of[2]) : all && hit === all ? num(all[1]) : none && hit === none ? num(none[1]) : undefined; if (b !== undefined && b !== q.n) continue;
    const a = of ? num(of[1]) : hit === but ? q.n - (num(but![1]) ?? 1) : hit === none ? 0 : hit === all ? q.n : num(some![1]); if (a === undefined || a > q.n) continue;
    // "Two weeks later", "one branch": a small number beside the noun is a count only when it can be one.
    if (hit === some && !/^(?:only|just)/i.test(hit[0]) && a < 2) continue;
    if (!q.counts.includes(a)) return { ok: false, text: hit[0] };
    return { ok: true, text: hit[0] };
  }
  // "Only the tandem takes longer" with no line on the graph: whichever is named has at least to be the longest.
  if (/\bonly\b/i.test(s) && at.v.small === "names" && !new RegExp(`\\bonly ${W}\\b`, "i").test(s) && !tally(m, s, at)?.names.length) {
    const y = colOf(t, at.v.y[0]), g = grouped(t, colOf(t, at.v.by!)!.name), by = colOf(g, at.v.by)!, up = /\b(?:over|above|past|beyond|exceed\w*|breaks?|broke|(?:more|longer|higher|greater|larger|louder|hotter|dearer|heavier) than)\b/i.test(s), down = /\b(?:under|below|within|inside|(?:less|shorter|lower|fewer|smaller|quieter|cooler|cheaper|lighter) than)\b/i.test(s), who = marksOf(g, by.name).filter((q) => q.re?.test(s)).map((q) => q.level);
    if (y?.num && who.length === 1 && up !== down) { const is = rowsOf(t, y), mine = is.find((i) => (by.lv ? by.levels?.[by.lv[i]!] : by.raw[i]) === who[0]); if (mine !== undefined && is.some((i) => (up ? y.num![i]! > y.num![mine]! : y.num![i]! < y.num![mine]!))) return { ok: false, text: `only ${who[0]}` }; }
  }
  // "Only the pond by the farm is over the limit": one, and the one that is named.
  const only = /\bonly\b/i.test(s) && at.v.by && !new RegExp(`\\bonly ${W}\\b`, "i").test(s) ? tally(m, s, at) : null;
  if (only?.names.length || only?.counts.length === 1) { const who = marksOf(grouped(t, colOf(t, at.v.by!)!.name), at.v.by!).filter((q) => q.re?.test(s)).map((q) => q.level); if (who.length === 1) return { ok: only!.names.length === 1 && only!.names[0] === who[0], text: `only ${who[0]}` }; }
  return null;
}

const clauses = (s: string) => s.split(/,\s|;|\s(?=(?:while|but|and|whereas|as|though|although|even as)\s)/i).map((q) => q.trim()).filter(Boolean);
const TIMES: [RegExp, number][] = [[/\bhalv(?:ed|es)\b|\bby half\b|\bhalf as\b/i, 0.5], [/\bdoubl(?:ed|es)\b|\btwice\b|\btwo times\b/i, 2], [/\btrebled\b|\btripl(?:ed|es)\b|\bthree times\b/i, 3], [/\bquadrupled\b|\bfour times\b/i, 4], [/\bfive times\b/i, 5], [/\bsix times\b/i, 6], [/\bten times\b/i, 10]];
/** How many times bigger, read as a person would: "nearly" from below, "more than" from above, "exactly" to the letter. */
export function timesFit(s: string, at: number, want: number, got: number): boolean {
  const by = s.slice(0, at), W = Math.max(want, 1 / want), x = Math.max(got, 1 / got);
  if (/\bexactly\s*$/i.test(by)) return Math.abs(x - W) <= W * 0.01;
  if (/\b(?:nearly|almost|not quite|close to|just under)\s*$/i.test(by)) return x < W * 1.005 && x >= W * 0.8;
  if (/\b(?:over|more than|above|at least|well over)\s*$/i.test(by)) return x > W * 0.995 && x <= W * 1.7;
  if (/\b(?:under|less than)\s*$/i.test(by)) return x < W * 1.005 && x >= W * 0.75;
  if (/\b(?:about|around|roughly|some|approximately|or so)\s*$/i.test(by)) return Math.abs(x - W) <= W * 0.17;
  return Math.abs(x - W) <= W * 0.12;
}
/**
 * "…while the town nearly tripled": the word sits in a clause about another column of the same table. The
 * column is the one the clause names, or the one whose numbers the write-up gives beside the clause's own words.
 */
export function otherColumn(m: Settled, s: string, at: At, text: string, want: number): boolean | null {
  if (!at) return null;
  const t = tableOf(m, at.v.table)!, part = clauses(s).find((q) => q.includes(text)); if (!part) return null;
  const mine = stems(part.replace(text, " ")), drawn = new Set([at.v.x, at.v.by, ...at.v.y]), run = colOf(t, at.v.x) ?? t.cols.find((c) => c.type === "date" || c.type === "order"); if (!mine.size) return null;
  const about1 = at.v.y.some((n) => [...stems(plainName(n))].some((w) => mine.has(w)));
  const near = m.sentences.filter((k) => !k.wary && k.under !== "table" && [...stems(k.text)].some((w) => mine.has(w)));
  let seen: boolean | null = null;
  for (const c of t.cols) {
    if (drawn.has(c.name) || !c.num || c.levels || c.type !== "number" || c.made) continue;
    const is = rowsOf(t, c, run); if (is.length < 2) continue; if (run?.num) is.sort((a, b) => run.num![a]! - run.num![b]!);
    const a = c.num[is[0]!]!, b = c.num[is.at(-1)!]!; if (!(a > 0 && b > 0)) continue;
    const named = [...stems(plainName(c.name))].some((w) => mine.has(w)), told = near.some((k) => { const n = k.text.replace(/,(?=\d{3})/g, ""); return [a, b].every((v) => new RegExp(`(?<![\\d.])${String(v).replace(".", "\\.")}(?![\\d]|\\.\\d)`).test(n)); });
    if (!named && !(told && !about1)) continue;
    // A thing that doubled went up, and one that halved went down.
    const verb = /^(?:doubl|trebl|tripl|quadrupl)/i.test(text) ? b > a : /^halv/i.test(text) ? b < a : true;
    if (verb && timesFit(s, s.indexOf(text), want, b / a)) return true; seen = false;
  }
  if (about1) return seen;
  // Or the write-up says it of the same thing in nearly the same words.
  const ours = [...mine].filter((w) => !/^(?:nearl|almos|about|aroun|exact|twice|doubl|tripl|trebl|times|three|four|five|than)/.test(w)), low = part.toLowerCase(), order = (t: string) => ours.map((w) => t.indexOf(w)).map((i, k, l) => !k || i > l[k - 1]!).join();
  if (ours.length && near.some((k) => ours.every((w) => stems(k.text).has(w)) && order(k.low) === order(low) && clauses(k.text).some((c) => (ours.some((w) => stems(c).has(w))) && TIMES.some(([re, w]) => { const h = re.exec(c); return !!h && w === want && !/\b(?:not|never|no|n['\u2019]t)\b[^,;]*$/i.test(c.slice(Math.max(0, h.index - 40), h.index)); })))) return true;
  return seen;
}

/** "Rose from 14 to 11": two typed numbers with "from" and "to" have to run the way the word says. */
export function typedRun(s: string): string | null {
  for (const q of s.matchAll(/\b(rose|risen|grew|grown|climbed|jumped|up|increased|fell|fallen|dropped|down|shrank|cut|sank|slipped)\b[^\d{}]{0,24}\bfrom (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)\S{0,6}(?: \w+)? to (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)/gi)) { const a = Number(q[2]!.replace(/,/g, "")), b = Number(q[3]!.replace(/,/g, "")), up = /^(?:r|g|cl|j|up|i)/i.test(q[1]!); if (a !== b && b > a !== up) return `"${q[1]}", and the numbers go ${b > a ? "up" : "down"}`; }
  return null;
}
export type { F };
export { about };
