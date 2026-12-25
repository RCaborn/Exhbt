import type { Settled } from "./card";
import { grouped, marksOf, moves, stems, type At } from "./claims";
import { colOf, tableOf } from "./choose";
import { levelOf } from "./lines";
import { has, numeric, type Col, type Table } from "./table";
import { book, plainName, plainNumber } from "./num";
import { kindOf, waysOf } from "./ways";

/**
 * What a sentence says that no single marked number can settle: how two columns run together, how many
 * rows went one way or passed a limit, and a word about another column of the same table. Each is worked
 * out from the rows. `null` always means the rows can't say.
 */
const NUM = book({
  no: 0,
  none: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
});
const num = (w?: string) => (w === undefined ? undefined : (NUM[w.toLowerCase()] ?? (/^\d/.test(w) ? Number(w.replace(/,/g, "")) : undefined)));
const rowsOf = (t: Table, ...cs: (Col | undefined)[]) =>
  Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] === 1 && cs.every((c) => !c || has(c, i)));

/** "Lighter as the span grows": the bottom scale has no everyday words of its own, so the half after "as" has to name it, by its heading or by what the write-up calls its numbers, "a span of 50". */
function asIt(m: Settled, t: Table, s: string, x: Col, y: Col, at: NonNullable<At>): string | true | null {
  const parts = s.split(/,?\s+as\s+(?=(?:the|a|an|its|their|more|[a-z]+s)\b)/i);
  if (parts.length !== 2 || /[,;]|\b(?:but|while|not|never|than)\b/i.test(s)) return null;
  const [a, b] = parts as [string, string],
    heads = stems(plainName(x.name)),
    vals = new Set(
      Array.from(x.num!)
        .filter((v) => Number.isFinite(v))
        .map(String),
    ),
    word = (b.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !/^(?:the|its|their|grows?|gets?|got|rises?|falls?|more|less)$/.test(w));
  const its =
    [...stems(b)].some((w) => heads.has(w)) ||
    word.some(
      (w) =>
        [...m.text.replace(/,(?=\d{3})/g, "").matchAll(new RegExp(`\\b${w}s? (?:of |size )?(\\d+(?:\\.\\d+)?)\\b`, "gi"))].filter((q) =>
          vals.has(String(Number(q[1]))),
        ).length > 1,
    );
  if (!its) return null;
  const up = new Set(moves(b).map((q) => q.way)),
    ky = kindOf(y.unit, y.name),
    own = new Set([...moves(a, y.unit), ...waysOf(a, ky)].map((q) => q.way));
  if (up.size !== 1 || own.size !== 1) return null;
  const is = rowsOf(t, x, y).sort((i, k) => x.num![i]! - x.num![k]!);
  if (is.length < 4 || at.v.only.length || at.v.by) return null;
  let agree = 0,
    against2 = 0;
  for (const [k, i] of is.entries())
    for (const j of is.slice(k + 1)) {
      const d = Math.sign((x.num![j]! - x.num![i]!) * (y.num![j]! - y.num![i]!));
      if (d > 0) agree++;
      else if (d < 0) against2++;
    }
  const go = (agree - against2) / Math.max(1, agree + against2);
  if (Math.abs(go) < 0.6) return "says the two go together, and the rows don't show it";
  return Math.sign(go) * [...up][0]! === [...own][0]!
    ? true
    : `"${moves(a, y.unit)[0]?.word ?? waysOf(a, ky)[0]!.word}", and the rows go the other way`;
}
/** "Dough rises sooner in a warmer room": one word belongs to the bottom scale and one to the side, and the rows say whether the two go together that way. */
export function across(m: Settled, s: string, at: At): string | true | null {
  if (!at) return null;
  const t = tableOf(m, at.v.table)!,
    x = colOf(t, at.v.x),
    y = colOf(t, at.v.y[0]);
  if (!x || !y || !numeric(x) || !numeric(y) || !x.num || !y.num || x.type === "date" || x.type === "order") return null;
  const kx = kindOf(x.unit, x.name),
    ky = kindOf(y.unit, y.name);
  if (kx === ky && kx) return null;
  if (!kx) return asIt(m, t, s, x, y, at);
  const X = waysOf(s, kx),
    own = (ky ? waysOf(s, ky) : moves(s).filter((q) => /^(?:more|less|fewer|higher|lower)$/i.test(q.word))).filter(
      (q) => !X.some((p) => p.at === q.at),
    ),
    Y = own.length ? own : plainWays(s, x, y, kx),
    a = new Set(X.map((q) => q.way)),
    b = new Set(Y.map((q) => q.way));
  if (a.size !== 1 || b.size !== 1) return null;
  const is = rowsOf(t, x, y).filter((i) =>
    at.v.only.every(
      (c) => c.op !== "=" || (colOf(t, c.col)?.levels ? colOf(t, c.col)!.levels![colOf(t, c.col)!.lv![i]!] : colOf(t, c.col)?.raw[i]) === c.value,
    ),
  );
  if (is.length < 4) return null;
  const mx = is.reduce((p, i) => p + x.num![i]!, 0) / is.length,
    my = is.reduce((p, i) => p + y.num![i]!, 0) / is.length;
  let xy = 0,
    xx = 0,
    yy = 0;
  for (const i of is) {
    const p = x.num[i]! - mx,
      q = y.num[i]! - my;
    xy += p * q;
    xx += p * p;
    yy += q * q;
  }
  const r = xy / Math.sqrt(xx * yy);
  if (!Number.isFinite(r) || Math.abs(r) < Math.max(0.25, 2 / Math.sqrt(is.length + 2)))
    return !ky ? null : `"${Y[0]!.word}", and the rows don't show it`;
  return Math.sign(r) * X[0]!.way === Y[0]!.way ? true : `"${Y[0]!.word}" where it is ${X[0]!.word}, and the rows go the other way`;
}

export const OVER =
  /\b(?:over|above|past|exceed\w*|beyond|broke|breaks?|breaking|(?:more|longer|higher|louder|heavier|hotter|dearer|greater|larger) than)\b/i;
export const UNDER =
    /\b(?:under|below|within|inside|(?:less|shorter|lower|quieter|lighter|cooler|cheaper|smaller) than|short of|miss(?:es|ed|ing)?)\b/i,
  LINE = /\b(?:limit|target|threshold|goal|standard|pass mark|benchmark|minimum|maximum|guideline|line|(?<=the )(?:brief|spec|specification))s?\b/i,
  MEETS = /\b(?:pass(?:es|ed)?|me[e]?ts?|fail(?:s|ed)?|miss(?:es|ed)?|safe|healthy|clear(?:s|ed)?|reach(?:es|ed)?|hit)\b/i;
type Tally = { n: number; counts: number[]; names: string[] };
/** How many of the things drawn do what the sentence says, one row a thing: went up or down from first to last, or stand over or under the line. */
export function tally(m: Settled, raw: string, at: At): Tally | null {
  if (!at) return null;
  // "Broke below the brief" is a thing giving way under the number, and not a limit broken.
  const s = raw.replace(/\b(?:broke|breaks?|breaking)(?= (?:below|under|short|before|at)\b)/gi, "gave way");
  const { v, f } = at,
    t = tableOf(m, v.table)!,
    ys = v.y.map((n) => colOf(t, n)).filter((c): c is Col => !!c?.num);
  if (!ys.length || (!v.small && !t.turned)) return null;
  const thing = colOf(t, t.turned?.thing ?? v.by) ?? t.cols.find((c) => c.type === "label"),
    name = (i: number) => (thing?.levels ? thing.levels[thing.lv![i]!] : thing?.raw[i]) ?? "",
    y = ys[0]!,
    when = v.small === "run" ? colOf(t, v.x) : undefined;
  const got: { name: string; first?: number; last: number }[] = [];
  if (t.turned || (when && thing && v.by))
    for (const n of new Set(rowsOf(t, y).map(name))) {
      const is = rowsOf(t, y, when)
        .filter((i) => name(i) === n)
        .sort((a, b) => when!.num![a]! - when!.num![b]!);
      if (is.length) got.push({ name: n, ...(is.length > 1 ? { first: y.num![is[0]!]! } : {}), last: y.num![is.at(-1)!]! });
    }
  else if (v.small === "pair" && ys.length === 2)
    for (const i of rowsOf(t, ...ys)) got.push({ name: name(i), first: ys[0]!.num![i]!, last: ys[1]!.num![i]! });
  else for (const i of rowsOf(t, y)) got.push({ name: v.small === "run" && !thing ? "" : name(i), last: y.num![i]! });
  if (got.length < 2) return null;
  const put = (...tests: ((q: (typeof got)[number]) => boolean)[]): Tally => {
    const hits = tests.map((q) => got.filter(q));
    return { n: got.length, counts: hits.map((h) => h.length), names: hits.length === 1 ? hits[0]!.map((h) => h.name) : [] };
  };
  const line = levelOf(m, v, f),
    aim = line?.kind === "aim" ? line.value : undefined;
  if (aim !== undefined && (LINE.test(s) || MEETS.test(s))) {
    // "Fewer than half meet it" and "two still miss it" can stand on either side, whichever side is good.
    if (LINE.test(s) && OVER.test(s) && !UNDER.test(s)) return put((q) => q.last > aim);
    if (LINE.test(s) && /\b(?:under|below|within|inside)\b/i.test(s) && !OVER.test(s)) return put((q) => q.last <= aim);
    return put(
      (q) => q.last > aim,
      (q) => q.last < aim,
      (q) => q.last >= aim,
      (q) => q.last <= aim,
    );
  }
  // "Dropping fines brought more back": what was done opens the sentence. What it did is the rest.
  const ways = new Set(
    [...moves(s, y.unit), ...waysOf(s, kindOf(y.unit, y.name))].filter((q) => !(q.at === 0 && /^\w+ing\b/i.test(s))).map((q) => q.way),
  );
  if (ways.size !== 1) return null;
  const way = [...ways][0]!;
  if (got.every((q) => q.first !== undefined)) return put((q) => Math.sign(q.last - q.first!) === way);
  // A column that is itself the change says which way each went by its sign.
  if (/\b(?:change|difference|gain|growth|rise)\b/i.test(y.name.replace(/_/g, " ")) || got.some((q) => q.last < 0))
    return put((q) => Math.sign(q.last) === way);
  return null;
}
/** "Four of five museums", "all four shops", "only two fans": the count the rows give, or null when they can't say. */
export function counted(m: Settled, raw: string, at: At): { ok: boolean; text: string } | null {
  if (!at) return null;
  const s = raw.replace(/\{([FS]\d+)\}(?: of \d+(?= of\b))?/g, (all, id: string) => {
    const f = m.facts.find((q) => q.id === id),
      q = f ? undefined : m.sid(id);
    return f?.kind === "count" ? String(f.value) : q && q.of !== undefined ? String(q.value) : all;
  });
  const t = tableOf(m, at.v.table)!,
    nouns = [...stems(`${t.rowName} ${plainName(t.turned?.thing ?? at.v.by ?? "")}`)],
    W = "(no|none|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|\\d+)",
    N = nouns.length ? `(?:${nouns.map((w) => w.slice(0, 5)).join("|")})\\w*` : "\u0000";
  // "Most rowers had a lower pulse": more than half of them, counted off the rows.
  {
    const q = new RegExp(
        `(?:^|(?<=\\b(?:in|for|at|by|with|and|though|because) ))most (?:of (?:the |my |our |them\\b ?)?)?(?:(?!of\\b)\\w+ )?(?:${N}|people|everyone|(?<=them ?))(?= |$)`,
        "i",
      ).exec(s),
      k = q && !/[,;]|\bbut\b/.test(s) ? tally(m, s.replace(q[0], " "), at) : null;
    if (q && k?.counts.length === 1) return { ok: k.counts[0]! * 2 > k.n, text: q[0].trim() };
  }
  // The rest of a sentence after a second statement, "; the last one still misses it", is counted by itself.
  // "Every class but one named": all of them do it, and the ones named after "but" don't.
  {
    const q = new RegExp(
        `\\b(?:every ${N}|all (?:of them |the ${N} |${N} )?)\\s*(?:but|except(?: for)?|apart from|bar|other than|save)\\s+(?!${W}\\b)([^;,]+)`,
        "i",
      ).exec(s),
      col = q && colOf(t, t.turned?.thing ?? at.v.by),
      k = q && col ? tally(m, s.replace(q[0], " "), at) : null;
    if (q && col && k?.counts.length === 1) {
      const g = grouped(t, col.name),
        out = marksOf(g, col.name)
          .filter((z) => z.re?.test(q[2]!) || q[2]!.toLowerCase().includes(z.level.toLowerCase()))
          .map((z) => z.level);
      if (out.length) return { ok: k.n - k.names.length === out.length && out.every((l) => !k.names.includes(l)), text: q[0].trim() };
    }
  }
  for (const part of s.split(/;|,? \b(?:but(?! (?:one|two|three|for)\b)|while|whereas)\b/i)) {
    const of = new RegExp(`\\b${W} (?:out )?of (?:the |my |our |all )?${W}\\b`, "i").exec(part),
      all = new RegExp(
        `\\b(?:all|every one of)(?: of)?(?: the| my| our)? ${W}\\b|\\b(?:every|each) ${N}(?! (?:but|except))|\\ball (?:the |my |our )?${N}`,
        "i",
      ).exec(part),
      but = new RegExp(`\\b(?:every ${N}|all) (?:but|except(?: for)?) ${W}\\b`, "i").exec(part),
      none = new RegExp(`\\b(?:none of(?: the| my)?(?: ${W})?|no ${N})\\b`, "i").exec(part),
      some = new RegExp(`(?<!\\b(?:of|the last|the first|the|than) (?:the |my |our |all )?)\\b(?:only |just )?${W} (?:\\w+ )?${N}`, "i").exec(part),
      hit = of ?? but ?? none ?? all ?? some;
    if (!hit) continue;
    const q = tally(m, part, at);
    if (!q) continue;
    const b = of ? num(of[2]) : all && hit === all ? num(all[1]) : none && hit === none ? num(none[1]) : undefined;
    if (b !== undefined && b !== q.n) continue;
    const a = of ? num(of[1]) : hit === but ? q.n - (num(but![1]) ?? 1) : hit === none ? 0 : hit === all ? q.n : num(some![1]);
    if (a === undefined || a > q.n) continue;
    // "Two weeks later", "one museum": a small number beside the noun is a count only when it can be one.
    if (hit === some && !/^(?:only|just)/i.test(hit[0]) && a < 2) continue;
    if (!q.counts.includes(a)) return { ok: false, text: hit[0] };
    return { ok: true, text: hit[0] };
  }
  // "Only the last one takes longer" with no line on the graph: whichever is named has at least to be the longest.
  if (/\bonly\b/i.test(s) && at.v.small === "names" && !new RegExp(`\\bonly ${W}\\b`, "i").test(s) && !tally(m, s, at)?.names.length) {
    const y = colOf(t, at.v.y[0]),
      g = grouped(t, colOf(t, at.v.by!)!.name),
      by = colOf(g, at.v.by)!,
      up =
        /\b(?:over|above|past|beyond|exceed\w*|breaks?|broke|(?:more|longer|higher|greater|larger|louder|hotter|dearer|heavier|further|farther|deeper|taller|slower|bigger|warmer|older|stronger) than)\b/i.test(
          s,
        ),
      down =
        /\b(?:under|below|within|inside|(?:less|shorter|lower|fewer|smaller|quieter|cooler|cheaper|lighter|nearer|closer|shallower|faster|quicker|colder|younger|weaker) than)\b/i.test(
          s,
        ),
      who = marksOf(g, by.name)
        .filter((q) => q.re?.test(s))
        .map((q) => q.level);
    if (y?.num && who.length === 1 && up !== down) {
      const is = rowsOf(t, y),
        mine = is.find((i) => (by.lv ? by.levels?.[by.lv[i]!] : by.raw[i]) === who[0]);
      if (mine !== undefined && is.some((i) => (up ? y.num![i]! > y.num![mine]! : y.num![i]! < y.num![mine]!)))
        return { ok: false, text: `only ${who[0]}` };
    }
  }
  // "Only the fan by the door is over the limit": one, and the one that is named.
  const only = /\bonly\b/i.test(s) && at.v.by && !new RegExp(`\\bonly ${W}\\b`, "i").test(s) ? tally(m, s, at) : null;
  if (only?.names.length || only?.counts.length === 1) {
    const who = marksOf(grouped(t, colOf(t, at.v.by!)!.name), at.v.by!)
      .filter((q) => q.re?.test(s))
      .map((q) => q.level);
    if (who.length === 1) return { ok: only!.names.length === 1 && only!.names[0] === who[0], text: `only ${who[0]}` };
  }
  return null;
}

const clauses = (s: string) =>
  s
    .split(/,\s|;|\s(?=(?:while|but|and|whereas|as|though|although|even as)\s)/i)
    .map((q) => q.trim())
    .filter(Boolean);
export const TIMES: [RegExp, number][] = [
  [/\bhalv(?:ed|es)\b|\bby half\b|\bhalf as\b/i, 0.5],
  [/\bdoubl(?:ed|es)\b|\btwice\b|\btwo times\b/i, 2],
  [/\btrebled\b|\btripl(?:ed|es)\b|\bthree times\b/i, 3],
  [/\bquadrupled\b|\bfour times\b/i, 4],
  [/\bfive times\b/i, 5],
  [/\bsix times\b/i, 6],
  [/\bten times\b/i, 10],
];
/** How many times bigger, read as a person would: "nearly" from below, "more than" from above, "exactly" to the letter. */
export function timesFit(s: string, at: number, want: number, got: number): boolean {
  const by = s.slice(0, at),
    W = Math.max(want, 1 / want),
    x = Math.max(got, 1 / got);
  if (/\bexactly\s*$/i.test(by)) return Math.abs(x - W) <= W * 0.01;
  if (/\b(?:nearly|almost|not quite|close to|just under)\s*$/i.test(by)) return x < W * 1.005 && x >= W * 0.8;
  if (/\b(?:over|more than|above|at least|well over)\s*$/i.test(by)) return x > W * 0.995 && x <= W * 1.7;
  if (/\b(?:under|less than)\s*$/i.test(by)) return x < W * 1.005 && x >= W * 0.75;
  if (/\b(?:about|around|roughly|some|approximately|or so)\s*$/i.test(by)) return Math.abs(x - W) <= W * 0.17;
  return Math.abs(x - W) <= W * 0.12;
}
/**
 * "…while pay nearly tripled": the word sits in a clause about another column of the same table. The
 * column is the one the clause names, or the one whose numbers the write-up gives beside the clause's own words.
 */
export function otherColumn(m: Settled, s: string, at: At, text: string, want: number): boolean | null {
  if (!at) return null;
  const t = tableOf(m, at.v.table)!,
    part = clauses(s).find((q) => q.includes(text));
  if (!part) return null;
  const mine = stems(part.replace(text, " ")),
    drawn = new Set([at.v.x, at.v.by, ...at.v.y]),
    run = colOf(t, at.v.x) ?? t.cols.find((c) => c.type === "date" || c.type === "order");
  if (!mine.size) return null;
  const about1 = at.v.y.some((n) => [...stems(plainName(n))].some((w) => mine.has(w)));
  const near = m.sentences.filter((k) => !k.wary && k.under !== "table" && [...stems(k.text)].some((w) => mine.has(w)));
  let seen: boolean | null = null;
  for (const c of t.cols) {
    if (drawn.has(c.name) || !c.num || c.levels || c.type !== "number" || c.made) continue;
    const is = rowsOf(t, c, run);
    if (is.length < 2) continue;
    if (run?.num) is.sort((a, b) => run.num![a]! - run.num![b]!);
    const a = c.num[is[0]!]!,
      b = c.num[is.at(-1)!]!;
    if (!(a > 0 && b > 0)) continue;
    const named = [...stems(plainName(c.name))].some((w) => mine.has(w)),
      told = near.some((k) => {
        const n = k.text.replace(/,(?=\d{3})/g, "");
        return [a, b].every((v) => new RegExp(`(?<![\\d.])${String(v).replace(".", "\\.")}(?![\\d]|\\.\\d)`).test(n));
      });
    if (!named && !(told && !about1)) continue;
    // A thing that doubled went up, and one that halved went down.
    const verb = /^(?:doubl|trebl|tripl|quadrupl)/i.test(text) ? b > a : /^halv/i.test(text) ? b < a : true;
    if (verb && timesFit(s, s.indexOf(text), want, b / a)) return true;
    seen = false;
  }
  if (about1) return seen;
  // Or the write-up says it of the same thing in nearly the same words.
  const ours = [...mine].filter((w) => !/^(?:nearl|almos|about|aroun|exact|twice|doubl|tripl|trebl|times|three|four|five|than)/.test(w)),
    low = part.toLowerCase(),
    order = (t: string) =>
      ours
        .map((w) => t.indexOf(w))
        .map((i, k, l) => !k || i > l[k - 1]!)
        .join();
  if (
    ours.length &&
    near.some(
      (k) =>
        ours.every((w) => stems(k.text).has(w)) &&
        order(k.low) === order(low) &&
        clauses(k.text).some(
          (c) =>
            ours.some((w) => stems(c).has(w)) &&
            TIMES.some(([re, w]) => {
              const h = re.exec(c);
              return !!h && w === want && !/\b(?:not|never|no|n['\u2019]t)\b[^,;]*$/i.test(c.slice(Math.max(0, h.index - 40), h.index));
            }),
        ),
    )
  )
    return true;
  return seen;
}

/** "Rose from 9 to 7": two typed numbers with "from" and "to" have to run the way the word says. */
export function typedRun(s: string): string | null {
  for (const q of s.matchAll(
    /\b(rose|risen|grew|grown|climbed|jumped|up|increased|fell|fallen|dropped|down|shrank|cut|sank|slipped)\b[^\d{}]{0,24}\bfrom (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)\S{0,6}(?: \w+)? to (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)/gi,
  )) {
    const a = Number(q[2]!.replace(/,/g, "")),
      b = Number(q[3]!.replace(/,/g, "")),
      up = /^(?:r|g|cl|j|up|i)/i.test(q[1]!);
    if (a !== b && b > a !== up) return `"${q[1]}", and the numbers go ${b > a ? "up" : "down"}`;
  }
  return null;
}
/** "Setting time falls as the milk gets warmer": a plain word for up or down belongs to the measure when its own half of the sentence names it and says nothing of the other. */
function plainWays(s: string, x: Col, y: Col, kx: NonNullable<ReturnType<typeof kindOf>>) {
  const parts = s.split(/\s(?=(?:as|when|where|with|while)\s)|,\s/i),
    has2 = (p: string, c: Col) => [...stems(plainName(c.name))].some((w) => stems(p).has(w));
  return parts.length === 2
    ? parts.flatMap((p) =>
        !waysOf(p, kx).length && has2(p, y) && !(has2(p, x) && !has2(p, y))
          ? moves(p).map((q) => ({ way: q.way, at: s.indexOf(p) + q.at, word: q.word }))
          : [],
      )
    : [];
}

/**
 * "The warmest jars set in less than half the time of the coolest": the two ends of the scale across, held against
 * each other, the one named first over the other.
 */
export function farEnds(m: Settled, s: string, at: At): string | true | null {
  if (!at) return null;
  const t = tableOf(m, at.v.table)!,
    x = colOf(t, at.v.x),
    y = colOf(t, at.v.y[0]);
  if (!x?.num || !y?.num || !numeric(x) || !numeric(y)) return null;
  const kx = kindOf(x.unit, x.name);
  if (!kx || /\btimes (?:faster|quicker|slower|sooner|less|fewer)\b/i.test(s)) return null;
  const est = [...s.matchAll(/\b([a-z]+)est\b/gi)].flatMap((q) => waysOf(`${q[1]}er`, kx).map((w) => ({ way: w.way, at: q.index })));
  if (!est.length || est.length > 2 || (est[1] && est[1].way === est[0]!.way)) return null;
  const half = /\bhalf (?:the|as)\b/i.exec(s),
    hit = half
      ? { want: 0.5, at: half.index, text: half[0] }
      : TIMES.flatMap(([re, w]) => {
          const h = re.exec(s);
          return h ? [{ want: w, at: h.index, text: h[0] }] : [];
        })[0];
  if (!hit) return null;
  const is = rowsOf(t, x, y).filter((i) => at.v.only.every((c) => c.op !== "=" || colOf(t, c.col)?.raw[i] === c.value)),
    lo = Math.min(...is.map((i) => x.num![i]!)),
    hi = Math.max(...is.map((i) => x.num![i]!)),
    mean = (v: number) => {
      const l = is.filter((i) => x.num![i] === v).map((i) => y.num![i]!);
      return l.reduce((a, b) => a + b, 0) / l.length;
    };
  const a = mean(est[0]!.way > 0 ? hi : lo),
    b = mean(est[0]!.way > 0 ? lo : hi);
  if (!(a > 0 && b > 0)) return null;
  const got = a / b,
    less = /\b(?:less than|under)\s*$/i.test(s.slice(0, hit.at)),
    more = /\b(?:more than|over)\s*$/i.test(s.slice(0, hit.at));
  // Less than half is a bigger gap than half, and less than twice is a smaller one.
  const fits =
    got < 1 === hit.want < 1 &&
    (hit.want < 1 && (less || more) ? (less ? got < 0.502 && got > 0.25 : got > 0.498 && got < 0.75) : timesFit(s, hit.at, hit.want, got));
  return fits ? true : `"${hit.text}" doesn't match the two ends`;
}

/** Every clause about another column is held against that column and taken off, so the rest can be read by itself. */
export function aside(
  m: Settled,
  s: string,
  at: Pick<NonNullable<At>, "v"> | null,
): { bad: string } | { rest: string; other: { col: Col; from: string; to: string } } | null {
  if (!at || at.v.form !== "time") return null;
  const t = tableOf(m, at.v.table)!,
    run = colOf(t, at.v.x),
    parts = s.split(/,?\s(?=(?:while|whereas|but|though|although)\s)/i);
  if (parts.length !== 2 || !run?.num) return null;
  const names = (p: string, c: Col) =>
      [...stems(plainName(c.name))].some((w) => stems(p).has(w)) ||
      new RegExp(
        `\\b${plainName(c.name)
          .toLowerCase()
          .split(" ")[0]!
          .replace(/[^a-z]/g, "")}\\b`,
        "i",
      ).test(p),
    mine = at.v.y.map((n) => colOf(t, n)).filter((c): c is Col => !!c);
  for (const [k, p] of parts.entries()) {
    if (/[{\d]/.test(p) || mine.some((c) => names(p, c))) continue;
    const c = t.cols.find(
      (q) => q.num && !q.levels && q.type === "number" && !q.made && !mine.includes(q) && q !== run && plainName(q.name).length > 2 && names(p, q),
    );
    if (!c?.num) continue;
    const is = rowsOf(t, c, run).sort((a, b) => run.num![a]! - run.num![b]!);
    if (is.length < 2 || is.some((i, j) => j > 0 && run.num![i] === run.num![is[j - 1]!])) continue;
    const a = c.num[is[0]!]!,
      b = c.num[is.at(-1)!]!;
    const ways = new Set([...moves(p), ...waysOf(p, kindOf(c.unit, c.name))].map((q) => q.way)),
      times = TIMES.flatMap(([re, w]) => {
        const h = re.exec(p);
        return h ? [{ w: /^by half$/i.test(h[0]) && ways.has(1) ? 1.5 : w, at: h.index, text: h[0] }] : [];
      })[0];
    if (!times && ways.size !== 1) continue;
    if (ways.size === 1 && Math.sign(b - a) !== [...ways][0])
      return { bad: `"${p.trim()}", and ${plainName(c.name).toLowerCase()} went the other way` };
    if (times && (!(a > 0 && b > 0) || b > a !== times.w > 1 || !timesFit(p, times.at, times.w, b / a)))
      return { bad: `"${times.text}" doesn't match ${plainName(c.name).toLowerCase()}` };
    const rest = parts[1 - k]!.replace(/^(?:while|whereas|but|though|although)\s+/i, "").trim();
    return rest.split(/\s+/).length >= 2 ? { rest, other: { col: c, from: plainNumber(a, c.dp), to: plainNumber(b, c.dp) } } : null;
  }
  return null;
}

/** "Rose from 98 to 171", typed out from the table's own row: they have to be that row's, in that order. */
export function typedCells(m: Settled, s: string, at: At): { ok: boolean; nums: string[] } | null {
  const q = /\bfrom (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)\S{0,4}(?: \w+)? to (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)/i.exec(
    s,
  );
  if (!at || !q || at.v.y.length !== 2 || at.v.small !== "pair") return null;
  const t = tableOf(m, at.v.table)!,
    [a, b] = [q[1]!, q[2]!].map((n) => Number(n.replace(/,/g, ""))),
    ys = at.v.y.map((n) => colOf(t, n)!),
    g = grouped(t, colOf(t, at.v.by!)!.name),
    who = marksOf(g, at.v.by!)
      .filter((k) => k.re?.test(s))
      .map((k) => k.level),
    by = colOf(g, at.v.by!)!;
  if (who.length !== 1) return null;
  const i = rowsOf(t, ...ys).find((r) => (by.lv ? by.levels?.[by.lv[r]!] : by.raw[r]) === who[0]);
  return i === undefined ? null : { ok: ys[0]!.num![i] === a && ys[1]!.num![i] === b, nums: [String(a), String(b)] };
}

/** "Epoxy made the strongest joints", "wood glue held firmer than superglue": the groups' own averages, in the everyday words for what was measured. */
export function among(m: Settled, s: string, at: At): string | true | null {
  if (!at?.v.by || at.v.y.length !== 1 || /\b(?:one of the|not|never|no)\b|n['\u2019]t\b/i.test(s)) return null;
  const t = tableOf(m, at.v.table)!,
    y = colOf(t, at.v.y[0]),
    kind = y && kindOf(y.unit, y.name);
  if (!y?.num || !numeric(y) || !kind || (!["marks", "nothing"].includes(at.v.form) && at.v.small !== "names")) return null;
  const g = grouped(t, colOf(t, at.v.by)!.name),
    by = colOf(g, at.v.by)!,
    sum = new Map<string, [number, number]>();
  for (const i of rowsOf(t, y)) {
    if (
      !at.v.only.every(
        (c) => c.op !== "=" || (colOf(t, c.col)?.lv ? colOf(t, c.col)!.levels![colOf(t, c.col)!.lv![i]!] : colOf(t, c.col)?.raw[i]) === c.value,
      )
    )
      continue;
    const l = (by.lv ? by.levels?.[by.lv[i]!] : by.raw[i]) ?? "";
    if (!l) continue;
    const q = sum.get(l) ?? [0, 0];
    sum.set(l, [q[0] + y.num[i]!, q[1] + 1]);
  }
  const mean = new Map([...sum].map(([l, [a, n]]) => [l, a / n]));
  if (mean.size < 2) return null;
  // The longest name that fits a place is the one meant: "wood glue" and not "glue".
  const low = s.toLowerCase(),
    named = [...mean.keys()]
      .map((l) => ({ l, i: low.search(new RegExp(`\\b${l.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?\\b`)) }))
      .filter((q) => q.i >= 0)
      .sort((a, b) => a.i - b.i || b.l.length - a.l.length)
      .filter((q, k, l) => !l.some((p, j) => j !== k && p.i <= q.i && p.i + p.l.length >= q.i + q.l.length && p.l.length > q.l.length)),
    alone = !/[{\d]/.test(s) && !TIMES.some(([re]) => re.test(s)) && !/[,;]|\b(?:and|but|while|though|although|whereas|yet)\b/i.test(s);
  const est = [...s.matchAll(/\b([a-z]+)est\b/gi)].flatMap((q) => waysOf(`${q[1]}er`, kind));
  if (
    est.length === 1 &&
    named.length === 1 &&
    !moves(s).length &&
    /\b(?:is|are|was|were|made|makes?|gave|gives?|had|has|have|needs?|needed|stays?|stayed|held|got) (?:by far )?the [a-z]+est\b/i.test(s)
  ) {
    const v = mean.get(named[0]!.l)!,
      all = [...mean.values()],
      end = est[0]!.way > 0 ? Math.max(...all) : Math.min(...all);
    return v !== end ? `"${named[0]!.l}" isn't the one at that end` : alone ? true : null;
  }
  const than = low.search(/\bthan\b/),
    w = than < 0 ? [] : waysOf(s.slice(0, than), kind);
  if (w.length === 1 && named.length === 2 && named[0]!.i < than && named[1]!.i > than) {
    const d = mean.get(named[0]!.l)! - mean.get(named[1]!.l)!;
    return Math.sign(d) !== w[0]!.way ? `"${w[0]!.word}", and it is the other way round` : alone ? true : null;
  }
  return null;
}

/** One line over the years: "grown every season", "from 48 to 95", "gained 47", read off its own readings. */
export function along(m: Settled, s: string, at: At): { ok: boolean; what: string; nums: string[] } | null {
  if (!at || at.v.form !== "time" || at.v.by || at.v.y.length !== 1) return null;
  const t = tableOf(m, at.v.table)!,
    x = colOf(t, at.v.x),
    y = colOf(t, at.v.y[0]);
  if (t.turned || !x?.num || !y?.num) return null;
  const on = rowsOf(t, x, y).sort((a, b) => x.num![a]! - x.num![b]!);
  if (on.length < 3 || on.some((i, k) => k > 0 && x.num![i] === x.num![on[k - 1]!])) return null;
  const v = on.map((i) => y.num![i]!);
  const ways = new Set([...moves(s, y.unit), ...waysOf(s, kindOf(y.unit, y.name))].map((q) => q.way));
  if (ways.size !== 1) return null;
  const way = [...ways][0]!,
    number = (q: string) => Number(q.replace(/,/g, ""));
  const run =
    /\bfrom (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)\S{0,4}(?: \w+)? to (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)/i.exec(s);
  if (run) {
    const [a, b] = [number(run[1]!), number(run[2]!)],
      i = v.indexOf(a),
      k = v.lastIndexOf(b);
    return i < 0 || k < 0 ? null : { ok: i < k && Math.sign(b - a) === way, what: run[0], nums: [String(a), String(b)] };
  }
  const each = /\b(?:every|each) (?:single )?(?:year|season|month|week|day|term|time|decade|census|visit|round|step)\b/i.exec(s);
  if (each) return { ok: v.every((q, k) => !k || Math.sign(q - v[k - 1]!) === way), what: each[0], nums: [] };
  const by =
    /\b(?:gain(?:ed|s)?|lost|loses?|add(?:ed|s)?|(?:rose|grew|went up|climbed|fell|dropped|went down) by) (?:about |around |just )?[£$€]?(\d[\d,]*(?:\.\d+)?)\b(?!\s?(?:%|per ?cent))/i.exec(
      s,
    );
  if (by) {
    const d = v.at(-1)! - v[0]!,
      n = number(by[1]!);
    return Math.abs(Math.abs(d) - n) < 1e-9
      ? { ok: Math.sign(d) === (/^(?:los|fell|drop|went down)/i.test(by[0]) ? -1 : 1), what: by[0], nums: [String(n)] }
      : null;
  }
  return null;
}

/** Two lines on one graph and a title about one of them: "delays on the coast line halved" is read off that line alone. */
export function oneLine(m: Settled, s: string, at: At): string | true | null {
  if (!at || at.v.form !== "time" || at.v.by || at.v.y.length < 2 || /[{\d]/.test(s) || clauses(s).length > 1) return null;
  const t = tableOf(m, at.v.table)!,
    x = colOf(t, at.v.x),
    ys = at.v.y.map((n) => colOf(t, n)).filter((c): c is Col => !!c?.num);
  if (t.turned || !x?.num) return null;
  const its = ys.filter((c) => {
    const others = new Set(ys.filter((q) => q !== c).flatMap((q) => [...stems(plainName(q.name))]));
    return [...stems(plainName(c.name))].some((w) => !others.has(w) && stems(s).has(w));
  });
  if (its.length !== 1) return null;
  const y = its[0]!;
  const on = rowsOf(t, x, y).sort((a, b) => x.num![a]! - x.num![b]!);
  if (on.length < 2 || on.some((i, k) => k > 0 && x.num![i] === x.num![on[k - 1]!])) return null;
  const a = y.num![on[0]!]!,
    b = y.num![on.at(-1)!]!;
  const hit = TIMES.flatMap(([re, w]) => {
    const h = re.exec(s);
    return h && !/\bas\b/i.test(h[0]) ? [{ w, at: h.index, text: h[0] }] : [];
  })[0];
  if (!hit || !(a > 0 && b > 0)) return null;
  return b > a === hit.w > 1 && timesFit(s, hit.at, hit.w, b / a) ? true : `"${hit.text}" doesn't match ${plainName(y.name).toLowerCase()}`;
}
