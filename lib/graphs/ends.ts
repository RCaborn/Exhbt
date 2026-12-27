import type { Settled } from "./card";
import { about, grouped, moves, type At } from "./claims";
import { colOf, tableOf } from "./choose";
import { kindOf, waysOf } from "./ways";
import { has, type Col, type Table } from "./table";
import { book, plainName } from "./num";
import { whenIn } from "./rows";
import { aboutWhich } from "./halves";
import { timesFit, TIMES } from "./beside";
import type { Said } from "./text";

/**
 * Four claims that have only one right answer in the rows, and that a careless title gets wrong by one name:
 * where a line peaked, which way something crossed nothing, which one gained most, and which group stands at the end.
 * A string is what is wrong. Null means the rows bear it out or can't say.
 */
const rowsOf = (t: Table, at: NonNullable<At>, ...cs: (Col | undefined)[]) =>
  Array.from({ length: t.n }, (_, i) => i).filter(
    (i) =>
      t.keep[i] === 1 &&
      cs.every((c) => !c || has(c, i)) &&
      at.v.only.every((c) => {
        const k = colOf(t, c.col);
        return c.op !== "=" || !k || (k.levels && k.lv ? k.levels[k.lv[i]!] : k.raw[i]) === c.value;
      }),
  );
const nameAt = (c: Col, i: number) => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : (c.raw[i] ?? ""));
const LOSS = "(?:loss(?:es)?|deficit|(?:the )?red|debt)",
  WIN = "(?:surplus(?:es)?|profits?|gain|(?:the )?black)";
export function ended(m: Settled, s: string, at: At): string | null {
  if (!at || /\b(?:one of the|among the|not|never|nearly|almost)\b|n['\u2019]t\b/i.test(s)) return null;
  const t = tableOf(m, at.v.table)!,
    ys = at.v.y.map((n) => colOf(t, n)).filter((c): c is Col => !!c?.num && !c.levels),
    y = ys[0],
    x = colOf(t, at.v.x);
  if (!y?.num) return null;
  const thing = colOf(t, t.turned?.thing ?? at.v.by),
    by = thing ? colOf(grouped(t, thing.name), thing.name) : undefined,
    who = (q: string) => (thing ? about(grouped(t, thing.name), thing.name, q) : null),
    it = who(s);
  const first = (is: number[]) => (x?.num ? [...is].sort((a, b) => x.num![a]! - x.num![b]!) : is);

  // "Sales peaked in spring": the point named is the top of the line, or of the one line the title names.
  const top =
    /\b(peak(?:s|ed)?|bottomed out|hit (?:its|their) (?:high|low)(?:est)?(?: point)?|(?:was|were) (?:at (?:its|their) |the )?(?:highest|lowest|busiest|quietest))\b/i.exec(
      s,
    );
  if (
    top &&
    !/\b(?:except|but|apart from|other than|every|all)\b/i.test(s) &&
    x?.num &&
    ys.length === 1 &&
    (at.v.small === "run" || at.v.form === "time")
  ) {
    const is = rowsOf(t, at, x, y).filter((i) => !it || !by || nameAt(by, i) === it),
      when = (q: string) =>
        whenIn({ cells: [], names: [], whens: [...new Map(is.map((i) => [x.num![i]!, x.raw[i]!]))].map(([v, label]) => ({ v, label })) }, x, q),
      said = when(s.slice(top.index)),
      named = said.length || !/^(?:was|were)/i.test(top[0]) ? said : when(s.slice(0, top.index));
    if (named.length === 1 && (it || !by) && new Set(is.map((i) => x.num![i])).size === is.length) {
      const low = /bottom|low|quiet/i.test(top[0]),
        v = is.map((i) => y.num![i]!),
        me = y.num[is.find((i) => x.num![i] === named[0])!]!;
      if (me !== (low ? Math.min(...v) : Math.max(...v))) return `"${top[0]}", and that isn't where it did`;
    }
  }

  // "More than half of the visitors", over how many rows gave each answer: the one named, out of all of them.
  const slab =
    /\b(?:(more than|over|less than|under|nearly|almost|about|just over|just under) )?(most|(?:a |one )?half|two thirds|three quarters|(?:a|one) (?:third|quarter|fifth|tenth)) of (?:the|all(?: the)?|my|our) (?!(?:rise|gain|growth|increase|drop|fall|change|difference|gap)\b)/i.exec(
      s,
    );
  if (slab && it && by && t.summary && /^Number of /.test(y.name)) {
    const is = rowsOf(t, at, y),
      sum = is.reduce((a, i) => a + y.num![i]!, 0),
      me = is.filter((i) => nameAt(by, i) === it).reduce((a, i) => a + y.num![i]!, 0),
      p = (100 * me) / sum,
      w = slab[2]!.toLowerCase(),
      want =
        w === "most" || /half/.test(w)
          ? 50
          : /two thirds/.test(w)
            ? 66.7
            : /three quarters/.test(w)
              ? 75
              : { third: 33.3, quarter: 25, fifth: 20, tenth: 10 }[w.split(" ")[1]!]!,
      l = (slab[1] ?? "").toLowerCase();
    const ok =
      w === "most" || /^(?:more than|over|just over)$/.test(l)
        ? p > want && p < want + (w === "most" ? 51 : 15)
        : /^(?:less than|under|nearly|almost|just under)$/.test(l)
          ? p < want && p > want - 12
          : Math.abs(p - want) <= 4;
    if (sum > 0 && !ok) return `"${slab[0].trim()}", and ${it} was ${me} of ${sum}`;
  }

  // "Went from a loss to a surplus": below nothing first and above it last.
  const cross = new RegExp(
    `\\bfrom (?:a |an )?(?:(${LOSS})|(${WIN})) (?:in)?to (?:a |an )?(?:(${LOSS})|(${WIN}))\\b|\\bturn(?:s|ed)? (?:a |an |its |their )?(?:(${LOSS})|(${WIN})) into (?:a |an )?(?:(${LOSS})|(${WIN}))\\b`,
    "i",
  ).exec(s);
  if (cross && it && by) {
    const is = rowsOf(t, at, ...ys).filter((i) => nameAt(by, i) === it),
      run = first(is),
      a = at.v.small === "pair" ? ys[0]!.num![is[0]!] : run.length > 1 ? y.num[run[0]!] : undefined,
      b = at.v.small === "pair" ? ys[1]?.num?.[is[0]!] : run.length > 1 ? y.num[run.at(-1)!] : undefined,
      was = cross[1] || cross[5] ? -1 : 1,
      now = cross[3] || cross[7] ? -1 : 1;
    if (a !== undefined && b !== undefined && a !== undefined && (Math.sign(a) !== was || Math.sign(b) !== now))
      return `"${cross[0]}", and the numbers go from ${a} to ${b}`;
  }

  // "The class helped the beginners most": the biggest of the changes, not the biggest of the readings.
  const did =
    /\b(help(?:s|ed)|benefit(?:s|ed)?|gain(?:s|ed)?|improv(?:es|ed)|chang(?:es|ed)|mov(?:es|ed)|suit(?:s|ed)|lift(?:s|ed)|rais(?:es|ed)|cuts?|lower(?:s|ed)|rose|fell|grew|dropped|shrank|slowed|shifted|affected|hit)\b[^,;]*?\b(?:the )?(most|least)\b(?!\s+of\b)/i.exec(
      s,
    );
  if (did && it && by && ((at.v.small === "pair" && ys.length === 2) || (t.turned && x?.num))) {
    const d = new Map<string, number>();
    for (const n of new Set(rowsOf(t, at, ...ys).map((i) => nameAt(by, i)))) {
      const is = first(rowsOf(t, at, ...ys).filter((i) => nameAt(by, i) === n)),
        v = at.v.small === "pair" ? ys[1]!.num![is[0]!]! - ys[0]!.num![is[0]!]! : y.num[is.at(-1)!]! - y.num[is[0]!]!;
      if (is.length) d.set(n, v);
    }
    const own = [
        ...new Set(
          [...moves(did[0], y.unit), ...waysOf(did[0], kindOf(y.unit, y.name))]
            .filter((q) => !/^(?:most|least|improv\w*)$/i.test(q.word))
            .map((q) => q.way),
        ),
      ],
      all = [...d.values()],
      up = all.filter((v) => v > 0).length,
      sign =
        own.length === 1 && /^(?:rais|lift|cut|lower|rose|fell|grew|drop|shrank|gain)/i.test(did[1]!)
          ? own[0]!
          : up * 2 > all.length
            ? 1
            : up * 2 < all.length
              ? -1
              : 0,
      me = d.get(it);
    if (sign && me !== undefined && all.length > 1) {
      const z = all.map((v) => v * sign),
        v = me * sign;
      if (/most/i.test(did[2]!) ? v !== Math.max(...z) : v !== Math.min(...z))
        return `"${did[1]} … ${did[2]}", and another one changed ${/most/i.test(did[2]!) ? "more" : "less"}`;
    }
  }

  // "Queues were longest at noon": over many rows, the group named has the highest average, or the highest middle.
  const est =
    /\b(?:(longest|highest|largest|biggest|greatest|loudest|hottest|warmest|heaviest|strongest|deepest|tallest|furthest|farthest|dearest|wettest|brightest|oldest)|(shortest|lowest|smallest|quietest|coolest|coldest|lightest|weakest|shallowest|nearest|closest|cheapest|driest|dimmest|youngest)|(slowest)|(fastest|quickest))\b/i.exec(
      s,
    );
  if (
    est &&
    it &&
    by &&
    !at.v.small &&
    !t.turned &&
    ys.length === 1 &&
    !/\b(?:single|ever|record|one-off|individual|of all)\b/i.test(s) &&
    (by.levels?.length ?? 0) > 1
  ) {
    const kind = kindOf(y.unit, y.name),
      timed = kind === "time";
    if ((est[3] || est[4]) && !timed) return null;
    // "The longest" of a thing that isn't measured in length or time says something else.
    const own = waysOf(`${est[0].replace(/est$/i, "er")}`, kind);
    if (!own.length && !/^(?:highest|largest|biggest|greatest|lowest|smallest)$/i.test(est[0]) && !est[3] && !est[4]) return null;
    const up = own[0] ? own[0].way > 0 : !!(est[1] ?? est[3]),
      vs = new Map<string, number[]>();
    for (const i of rowsOf(t, at, y, by)) {
      const n = nameAt(by, i);
      if (n) vs.set(n, [...(vs.get(n) ?? []), y.num[i]!]);
    }
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
      mid = (v: number[]) => {
        const l = [...v].sort((a, b) => a - b),
          k = l.length >> 1;
        return l.length % 2 ? l[k]! : (l[k - 1]! + l[k]!) / 2;
      };
    const stands = [mean, mid].some((of) => {
      const q = [...vs].map(([n, v]) => [n, of(v)] as const),
        me = q.find(([n]) => n === it)?.[1];
      return me === undefined || q.every(([, v]) => (up ? v <= me : v >= me));
    });
    if (vs.size > 1 && !stands) return `"${est[0]}", and it isn't`;
  }
  return null;
}

/** "The north was most often late", over shares: the one named has to stand alone at one end, whichever answer the sentence speaks of. */
export function oftenest(m: Settled, s: string, at: At): string | null {
  if (
    !at ||
    at.v.form !== "shares" ||
    at.v.y.length !== 1 ||
    !/\b(?:most|least) (?:often|likely|frequently)\b/i.test(s) ||
    /\{|\b(?:one of the|among the|not|never)\b/i.test(s)
  )
    return null;
  const t = tableOf(m, at.v.table)!,
    over = at.v.by ?? at.v.x,
    y = colOf(t, at.v.y[0]),
    by = over ? colOf(grouped(t, over), over) : undefined,
    it = by && over ? about(grouped(t, over), over, s) : null;
  if (!it || !by?.levels || !y?.levels || y.levels.length !== 2 || !y.lv) return null;
  const got = new Map<string, [number, number]>();
  for (const i of rowsOf(t, at, y, by)) {
    const q = got.get(nameAt(by, i)) ?? [0, 0];
    q[0] += y.lv[i]! === 1 ? 1 : 0;
    q[1]++;
    got.set(nameAt(by, i), q);
  }
  const of = (n: string) => got.get(n)![0] / got.get(n)![1],
    me = got.has(it) ? of(it) : undefined,
    rest = [...got.keys()].filter((n) => n !== it).map(of);
  return me === undefined || !rest.length || rest.every((v) => v < me) || rest.every((v) => v > me)
    ? null
    : `"${/\b(?:most|least) \w+/i.exec(s)![0]}", and ${it} isn't at either end`;
}
/** The rows a phrase picks out in the write-up's own words: "the farms with a pond", when a sentence says which of them have a pond. */
function setOf(m: Settled, by: Col, phrase: string): string[] | null {
  const want = phrase.toLowerCase().match(/[a-z]{3,}/g) ?? [],
    all = by.levels ?? [...new Set(by.raw)];
  if (!want.length) return null;
  for (const w of m.sentences)
    for (const part of w.text.split(/;/)) {
      const low = part.toLowerCase(),
        its = all.filter((l) => l && low.includes(l.toLowerCase()));
      if (
        its.length &&
        its.length < all.length &&
        want.every((q) => low.includes(q.slice(0, 5))) &&
        !/\b(?:not|never|without|no)\b|n['\u2019]t\b/i.test(low)
      )
        return its;
    }
  return null;
}
/**
 * A before and an after for each thing, with how far they moved said in words: "costs more than halved at every
 * farm", "more than half of the beginners left". Each thing the words are about has to have done it.
 */
export function pairSays(m: Settled, s: string, at: At): string | true | null {
  if (!at || at.v.small !== "pair" || at.v.y.length !== 2 || /\{|\b(?:not|never|nor|without|than half the)\b|n['\u2019]t\b/i.test(s)) return null;
  const t = tableOf(m, at.v.table)!;
  if (/\d/.test(at.v.y.reduce((q, n) => q.toLowerCase().replace(plainName(n).toLowerCase(), " "), s))) return null;
  const [a, b] = at.v.y.map((n) => colOf(t, n)),
    thing = colOf(t, at.v.by) ?? t.cols.find((c) => c.type === "label");
  if (!a?.num || !b?.num || !thing) return null;
  const by = colOf(grouped(t, thing.name), thing.name)!,
    is = rowsOf(t, at, a, b),
    it = about(grouped(t, thing.name), thing.name, s),
    lone = !/[,;]|\b(?:and|but|while|though|although|whereas)\b/i.test(s);
  // "More than half of the beginners left": out of the number they began with.
  const went =
    /\b(?:(more than|over|just over|less than|under|nearly|almost|just under|about) )?(half|a third|a quarter|two thirds|three quarters) (?:of )?(?:the |its |their |our )?[a-z ]*?\b(left|quit|went|gone|lost|leav\w+|dropped out|gave up|stopped coming)\b|\blost (?:(more than|over|just over|less than|under|nearly|almost|just under|about) )?(half|a third|a quarter|two thirds|three quarters)\b/i.exec(
      s,
    );
  if (went && it) {
    const i = is.find((q) => nameAt(by, q) === it);
    if (i === undefined || !(a.num[i]! > 0)) return null;
    const p = 100 * (1 - b.num[i]! / a.num[i]!),
      want = { half: 50, "a third": 33.3, "a quarter": 25, "two thirds": 66.7, "three quarters": 75 }[(went[2] ?? went[5]!).toLowerCase()]!,
      l = (went[1] ?? went[4] ?? "").toLowerCase();
    const ok = /^(?:more than|over|just over)$/.test(l)
      ? p > want && p < want + 20
      : /^(?:less than|under|nearly|almost|just under)$/.test(l)
        ? p < want && p > want - 12
        : Math.abs(p - want) <= 5;
    return ok ? lone || null : `"${went[0]}", and ${it} went from ${a.num[i]} to ${b.num[i]}`;
  }
  // "Still losing money in March": below nothing in the column named, counted, and no other than the one named.
  const red = /\b(?:los(?:ing|t|es?) money|in the red|(?:made|making|ran|running) (?:a|at a) loss|(?:made|making) losses)\b/i.test(s),
    col = red
      ? at.v.y
          .map((n) => colOf(t, n)!)
          .filter((c) => {
            const w = plainName(c.name).toLowerCase();
            return new RegExp(`\\b${w.replace(/[^\w ]/g, ".")}(?![\\w])`).test(s.toLowerCase());
          })
      : [];
  if (red && lone && (col.length === 1 || (/\bstill\b/i.test(s) && !col.length))) {
    const c = col[0] ?? b,
      down = is.filter((i) => c.num![i]! < 0).map((i) => nameAt(by, i)),
      n = /\b(no|one|two|three|four|five|six|seven|eight|nine|ten|all|every|each)\b/i.exec(s)?.[1]?.toLowerCase(),
      k = n === undefined ? undefined : /^(?:all|every|each)$/.test(n) ? is.length : n === "no" ? 0 : MANY[n],
      bad = it ? !down.includes(it) || (/\bonly\b/i.test(s) && down.length !== 1) : k !== undefined && k !== down.length;
    if (it || k !== undefined)
      return bad ? `losing money, and in ${plainName(c.name)} it was ${down.length ? down.join(" and ") : "none of them"}` : true;
  }
  // "The north thinned most": a word for the change that isn't on any list still means the biggest change there is, in size or as a share.
  const far = /\b([a-z]{2,}ed) (?:the )?most\b(?!\s+of\b)(?!\s+[a-z]+s\b)/i.exec(s);
  if (far && it && lone && !moves(far[1]!, a.unit).length) {
    const d = is.map((i) => ({
        n: nameAt(by, i),
        by: Math.abs(b.num![i]! - a.num![i]!),
        of: a.num![i]! ? Math.abs(b.num![i]! / a.num![i]! - 1) : 0,
      })),
      me = d.find((q) => q.n === it);
    if (me && me.by < Math.max(...d.map((q) => q.by)) && me.of < Math.max(...d.map((q) => q.of)))
      return `"${far[0]}", and it changed less than another`;
  }
  // "More than halved at every farm": every one of them, or the ones the write-up says it is about.
  const h = TIMES.flatMap(([re, w]) => {
      const q = re.exec(s);
      return q && /^(?:halv|doubl|trebl|tripl|quadrupl)/i.test(q[0]) ? [{ w, q }] : [];
    })[0],
    each = /\b(?:all|every|each|both)\b/i.test(s);
  // "Every team lost players", with a name for the rows that no heading gives: it stands when every row went that way.
  if (!h) {
    const ways = new Set(moves(s, a.unit).map((q) => q.way));
    return !it &&
      lone &&
      /^(?:every(?:one|body)|(?:every|each|all(?: of)?(?: the)?) \w+) \w+(?: \w+){0,3}$/i.test(s.trim()) &&
      ways.size === 1 &&
      is.every((i) => Math.sign(b.num![i]! - a.num![i]!) === [...ways][0])
      ? true
      : null;
  }
  const tail = /\b(?:that|which|with|where)\s+(?:had |have |got |were given |were )?(.+)$/i.exec(s.slice(h.q.index))?.[1],
    its = it ? [it] : each ? is.map((i) => nameAt(by, i)) : tail ? setOf(m, by, tail) : null;
  if (!its) return null;
  const fits = (i: number) => a.num![i]! > 0 && b.num![i]! / a.num![i]! > 1 === h.w > 1 && timesFit(s, h.q.index, h.w, b.num![i]! / a.num![i]!),
    bad = is.find((i) => its.includes(nameAt(by, i)) && !fits(i));
  return bad !== undefined ? `"${h.q[0]}", and ${nameAt(by, bad)} went from ${a.num[bad]} to ${b.num[bad]}` : lone || null;
}

/* ---------------- a few stated numbers, with no rows behind them ---------------- */

const PART: Record<string, number> = book({ half: 50, third: 100 / 3, quarter: 25, fifth: 20, sixth: 100 / 6, tenth: 10 }),
  MANY: Record<string, number> = book({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 });
/** Which way past the number the words before it lean: "nearly", "more than", or neither. */
const lean = (s: string) =>
  /\b(?:nearly|almost|just under|not quite|close to|under|less than)\s*(?:a\s+)?$/i.test(s)
    ? -1
    : /\b(?:over|more than|above|at least|just over|well over)\s*(?:a\s+)?$/i.test(s)
      ? 1
      : 0;
/**
 * A share, a fraction or a "times" said in words over two or three stated numbers: "nearly four in five", "about a third
 * quicker", "more than twice as many as before". It is worked out from the numbers drawn, and `rest` is the sentence with those words
 * taken out, for the other checks. Null when there is nothing of the kind in the sentence or the numbers can't say.
 */
export function fewClaims(m: Settled, s: string, drawn: Said[], names: string[]): { bad?: string; text: string; rest: string } | null {
  // "40 said yes, which is 80%": where the two stand in one sentence and a third number is what 40 is out of, 80% is what it comes to.
  const beside = (q: Said) =>
    m.said.find(
      (p) =>
        p !== q &&
        p.unit === "%" &&
        p.where.some((w) => q.where.includes(w)) &&
        m.said.some((n) => !n.unit && n.value > q.value && Math.abs((100 * q.value) / n.value - p.value) < 0.6),
    )?.value;
  const share = (q: Said) => (q.of ? (100 * q.value) / q.of : q.unit === "%" ? q.value : beside(q)),
    out = (text: string, ok: boolean, rest = s.replace(text, " ").replace(/\s+/g, " ").trim()) => ({
      text,
      rest,
      ...(ok ? {} : { bad: `"${text}" doesn't match the numbers` }),
    });
  // Which side of the change a number stands on, "30 lost before we changed it and 12 after".
  const side = (q?: Said) => {
    for (const w of q?.where ?? []) {
      const c = w.text.split(/,|;|\band\b|\bfrom\b|\bto\b/i).find((c) => c.includes(q!.text)),
        was = !!c && /\b(?:before|beforehand|at first|originally)\b/i.test(c),
        now = !!c && /\b(?:after|afterwards|since|now)\b/i.test(c);
      if (was !== now) return was ? 0 : 1;
    }
    return undefined;
  };
  // "Nearly four in five": the share itself.
  const po =
      /\b(one|two|three|four|five|six|seven|eight|nine)(?: [a-z]+)?(?: out of| in| of)(?: every)? (two|three|four|five|six|seven|eight|nine|ten)\b/i.exec(
        s,
      ),
    shares = drawn.map(share);
  if (po && shares.every((q) => q !== undefined)) {
    const p = (100 * MANY[po[1]!.toLowerCase()]!) / MANY[po[2]!.toLowerCase()]!,
      l = lean(s.slice(0, po.index)),
      k = drawn.length > 1 ? aboutWhich(m, drawn, names, s) : 0,
      fit = (v: number) => (l < 0 ? v < p + 0.5 && v > p - 6 : l > 0 ? v > p - 0.5 && v < p + 10 : Math.abs(v - p) <= 4);
    if (p <= 100) return out(po[0], k >= 0 ? fit(shares[k]!) : shares.some((q) => fit(q!)));
  }
  // "Rose from 10 to 25": where the write-up gives each number a year, the first of them has to be the earlier.
  const run = /\bfrom [£$€]?(\d[\d,]*(?:\.\d+)?)\S{0,4}(?: \w+)? to [£$€]?(\d[\d,]*(?:\.\d+)?)/i.exec(s);
  if (run) {
    const [a, b] = [run[1]!, run[2]!].map((q) => m.said.find((k) => k.value === Number(q.replace(/,/g, "")) && k.where.some((w) => !w.wary))),
      year = (q?: Said) => {
        for (const w of q?.where ?? []) {
          const i = w.text.indexOf(q!.text),
            ys = [...w.text.matchAll(/\b(?:19|20)\d\d\b/g)];
          if (i < 0 || !ys.length) continue;
          const part = w.text.lastIndexOf(" and ", i),
            end = w.text.indexOf(" and ", i),
            own = ys.filter((y) => y.index > part && (end < 0 || y.index < end));
          if ((own.length ? own : ys).length === 1) return Number((own.length ? own : ys)[0]![0]);
        }
        return undefined;
      },
      p = year(a),
      q = year(b);
    if (side(a) === 1 && side(b) === 0) return { text: run[0], rest: s, bad: `"${run[0]}", and it ran the other way` };
    if (p !== undefined && q !== undefined && p > q) return { text: run[0], rest: s, bad: `"${run[0]}", and it ran the other way` };
  }
  // "Costs less than half the old one": the one named first out of the other.
  const halfOf = /\bhalf (?:of )?(?:the|as|what|that)\b/i.exec(s);
  if (halfOf && names.length === drawn.length && drawn.length > 1) {
    const p = aboutWhich(m, drawn, names, s.slice(0, halfOf.index)),
      q = aboutWhich(m, drawn, names, s.slice(halfOf.index + 4)),
      l = lean(s.slice(0, halfOf.index));
    if (p >= 0 && q >= 0 && p !== q && drawn[p]!.unit === drawn[q]!.unit && drawn[q]!.value > 0) {
      const r = drawn[p]!.value / drawn[q]!.value;
      return out(
        halfOf[0],
        /\b(?:under|less than)\s*$/i.test(s.slice(0, halfOf.index))
          ? r < 0.5 && r > 0.2
          : l < 0
            ? r < 0.505 && r > 0.4
            : l > 0
              ? r > 0.495 && r < 0.65
              : Math.abs(r - 0.5) < 0.04,
      );
    }
  }
  // "The new glue held most": the one named against all the others drawn, where they are in one unit.
  const est =
    /\b(?:(most|highest|largest|biggest|greatest|longest|strongest|heaviest|loudest)|(least|lowest|fewest|smallest|shortest|weakest|lightest|quietest))\b(?!\s+of\b)/i.exec(
      s,
    );
  if (
    est &&
    names.length === drawn.length &&
    drawn.length > 1 &&
    new Set(drawn.map((q) => q.unit)).size === 1 &&
    new Set(names.map((n) => n.toLowerCase())).size === names.length
  ) {
    const k = aboutWhich(m, drawn, names, s),
      all = drawn.map((q) => q.value);
    if (k >= 0) return out(est[0], all[k] === (est[1] ? Math.max(...all) : Math.min(...all)));
  }
  // A before and an after: "losses nearly halved", "the new rota made shifts longer".
  if (drawn.length === 2 && !/\bthan\b|\b(?:not|never|no)\b|n['\u2019]t\b|\b(?:by|from) [\d£$€{]|\b(?:half|third|quarter)\b/i.test(s)) {
    const when = drawn.map((q) => side(q)),
      i = when.indexOf(0),
      j = when.indexOf(1),
      a = drawn[i]?.value,
      b = drawn[j]?.value;
    if (a !== undefined && b !== undefined && a > 0 && b > 0 && drawn[i]!.unit === drawn[j]!.unit) {
      const hit = TIMES.flatMap(([re, w]) => {
        const h = re.exec(s);
        return h && /^(?:halv|doubl|trebl|tripl|quadrupl)/i.test(h[0]) ? [{ w, h }] : [];
      })[0];
      if (hit) return out(hit.h[0], b / a > 1 === hit.w > 1 && timesFit(s, hit.h.index, hit.w, b / a));
      const ms = [...moves(s, drawn[i]!.unit), ...waysOf(s, kindOf(drawn[i]!.unit))],
        ways = new Set(ms.map((q) => q.way));
      if (ways.size === 1 && a !== b && [...ways][0] !== Math.sign(b - a))
        return { text: ms[0]!.word, rest: s, bad: `"${ms[0]!.word}", and it went from ${a} to ${b}` };
    }
  }
  // Three or four things, two of them named: "the new glue held more than twice the old".
  if (drawn.length > 2 && names.length === drawn.length) {
    const hit = TIMES.flatMap(([re, w]) => {
      const h = re.exec(s);
      return h ? [{ w, h }] : [];
    })[0];
    if (!hit || /\b(?:doubl|trebl|tripl|halv|quadrupl)/i.test(hit.h[0])) return null;
    const after = s.slice(hit.h.index + hit.h[0].length),
      a = aboutWhich(m, drawn, names, s.slice(0, hit.h.index)),
      b = aboutWhich(m, drawn, names, after);
    if (a < 0 || b < 0 || a === b || !(drawn[b]!.value > 0) || drawn[a]!.unit !== drawn[b]!.unit) return null;
    const x = drawn[a]!.value / drawn[b]!.value;
    return out(hit.h[0], x > 1 === hit.w > 1 && timesFit(s, hit.h.index, hit.w, x));
  }
  if (drawn.length !== 2 || !names.length) return null;
  const v = drawn.map((q) => share(q) ?? q.value),
    unit = drawn[0]!.unit,
    on = (q: string) => aboutWhich(m, drawn, names, q);
  if (!(v[0]! > 0 && v[1]! > 0)) return null;
  // "About a third quicker", "a quarter fewer than before": how far the one named stands from the other.
  const part = /\b(?:a|one|two|three)[ -](half|thirds?|quarters?|fifths?|sixth|tenth)\s+(?:as\s+)?([a-z]+(?:er|ss|re|\s+[a-z]+))\b/i.exec(s);
  if (part) {
    const p = PART[part[1]!.toLowerCase().replace(/s$/, "")]! * (MANY[/^\w+/.exec(part[0])![0].toLowerCase()] ?? 1),
      after = s.slice(part.index),
      than = /\bthan\b/i.exec(after),
      k = on(than ? s.slice(0, part.index + than.index) : s),
      ways = new Set([...moves(part[2]!, unit), ...waysOf(part[2]!, kindOf(unit))].map((q) => q.way));
    if (k < 0 || ways.size !== 1) return null;
    const got = (100 * (v[k]! - v[1 - k]!)) / v[1 - k]!,
      l = lean(s.slice(0, part.index)),
      a = Math.abs(got),
      fit = l < 0 ? a < p + 0.5 && a > p - 8 : l > 0 ? a > p - 0.5 && a < p + 12 : Math.abs(a - p) <= 4;
    const r = out(part[0], fit && Math.sign(got) === [...ways][0]);
    return r.bad && fit ? { ...r, bad: `"${part[0]}", and it is the other way round` } : r;
  }
  // "Twice as many cups as plates", "takes twice as long": the one named first over the other.
  const times = TIMES.flatMap(([re, w]) => {
    const h = re.exec(s);
    return h ? [{ w, h }] : [];
  })[0];
  if (!times) return null;
  const { w, h } = times,
    after = s.slice(h.index + h[0].length),
    as = /\bas\b(?!\s+(?:many|much|long|often|likely|high|big|far|fast|heavy|loud)\b)|\bthan\b/i.exec(after);
  if (/\b(?:doubl|trebl|tripl|halv|quadrupl)/i.test(h[0])) return null;
  const k = on(as ? s.slice(0, h.index) + after.slice(0, as.index) : s),
    less = /\btimes\s+(?:less|fewer|lower|smaller|shorter)\b/i.test(s),
    quick = !!unit && kindOf(unit) === "time" && /\b(?:quicker|faster)\b/i.test(s) && !/\btimes as (?:long)\b/i.test(s);
  if (k < 0) return null;
  const x = v[k]! / v[1 - k]!,
    want = less || quick ? 1 / w : w,
    r = out(h[0], x > 1 === want > 1 && timesFit(s, h.index, w, x));
  return x > 1 !== want > 1 ? { ...r, bad: `"${h[0]}", and it is the other way round` } : r;
}

/** "The north sent fewer orders on time than the south": how many of each group's rows gave the answer the picture is about, one group against the other. */
export function moreOf(m: Settled, s: string, at: At): string | true | null {
  if (!at || at.v.form !== "shares" || /\{|\d|\bn['\u2019]t\b|\b(?:not|never|no|late|without|twice|times|half|third|quarter|much|far)\b/i.test(s))
    return null;
  const h = /\b(more|fewer|less)\b(?: [a-z]+){0,5}? than\b/i.exec(s),
    over = at.v.by ?? at.v.x,
    t = tableOf(m, at.v.table)!,
    c = colOf(t, over),
    base = at.f.parts?.[0] ?? at.f;
  if (!h || !c?.levels || !over || !["count", "share"].includes(base.kind)) return null;
  const y = plainName(base.cols[0] ?? "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 3);
  if (!y.length || !y.some((w) => s.toLowerCase().includes(w.slice(0, 5)))) return null;
  const g = grouped(t, over),
    a = about(g, over, s.slice(0, h.index)) ?? null,
    b = about(g, over, s.slice(h.index + h[0].length));
  if (!a || !b || a === b) return null;
  const of = (l: string, kind: string) =>
      m.facts.find(
        (f) =>
          f.table === t.id &&
          f.kind === kind &&
          !f.parts &&
          f.cols[0] === base.cols[0] &&
          f.conds.length === base.conds.length &&
          f.conds.some((k) => k.col === over && k.value === l) &&
          f.conds.every((k) => k.col === over || base.conds.some((d) => d.col === k.col && d.value === k.value)),
      ),
    A = of(a, "count"),
    B = of(b, "count");
  if (!A || !B || !A.of || !B.of) return null;
  // The count and the share have to say the same, or a reader of either would be misled.
  const way = /more/i.test(h[1]!) ? 1 : -1,
    d = Math.sign(A.value - B.value),
    r = Math.sign(A.value / A.of - B.value / B.of);
  return d === way && r === way
    ? !/[,;]|\b(?:and|but|while|as)\b/i.test(s) || null
    : d === -way || r === -way
      ? `"${h[1]}", and the counts go the other way`
      : null;
}
