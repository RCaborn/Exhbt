import { written, type Written } from "../written";
import { isGap } from "../num";
import type { Col, Table } from "../table";
import { has, kept, low, number, sayCol, squash } from "./kit";

/**
 * Where a sift's numbers come from: a log with a row for each record, a table of stages, or the write-up's own sentences. Each comes out as the steps
 * there were and the ways out between them, and only when every step is the one before it less those who went. One that doesn't add up says which.
 */
export type Way = {
  /** Reads on after its count: "17 not about care leavers". */ name: string;
  /** How many steps it had passed. The last of all are those who stayed. */ at: number;
  n: number;
  rows?: number[];
};
export type Sifted = { /** What each count is called, the first and the last included: "found", "in the review". */ steps: string[]; ways: Way[] };
/** 343 less 268 is 75, and the source says 78. */
export type Odd = { had: number; gone: number[]; says: number };
export const isOdd = (q: Sifted | Odd | null): q is Odd => !!q && "says" in q;

const OUT =
  /\b(?:duplicat\w*|exclu\w*|remov\w*|withdr[ae]w\w*|drop(?:ped|s)?|drop[- ]?outs?|lost|losing|reject\w*|ineligible|declin\w*|discard\w*|left out|threw out|ruled out|screened out|took out|turned (?:down|away)|refus\w*|cancel\w*|never|without|missing|unable|unusable|missed|said no|failed|fail|gave up|quit|couldn['\u2019]?t|could not|didn['\u2019]?t|did not|weren['\u2019]?t|were not|wasn['\u2019]?t|not|no|none|too (?:old|young|late|few)|no[- ]shows?|opted out|dismissed|sifted out|went no further|bounced|abandon\w*)\b/i;
const STAY =
  /\b(?:left(?! out)|leaving|leaves|remain\w*|kept|stayed|included|met every|went into|made it|came (?:back|through)|finished|completed|final(?:ly)?|reached|got through|passed)\b/i;
const REVIEW = /\b(?:duplicates?|abstracts?|full[\s_-]*texts?|screen(?:ed|ing)?)\b/i;
const POS =
    /^(?:y|yes|true|1|in|incl(?:ude[ds]?)?|pass(?:ed)?|accept(?:ed)?|eligible|kept|keep|complete[d]?|attended|hired|offered|enrolled|randomi[sz]ed|consented|retained|reached|success(?:ful)?|done|converted|paid|continued|invited|shortlisted|through|x|\u2713|\u2714)$/i,
  NEG =
    /^(?:n|no|false|0|out|none|excl(?:ude[ds]?)?|reject(?:ed)?|fail(?:ed)?|ineligible|unsuccessful|declined|withdr[ae]wn?|dropped(?: out)?|lost(?: to follow[- ]?up)?|refused|did not attend|dna|absent|removed|missing)$/i;
const BAD = /\bdup(?:e?s?|licat\w*)\b|duplicat|exclu|remov|withdr|drop(?:ped)?[\s_-]?out|reject|ineligib|\blost\b|cancel|unsubscrib|\bleft\b/i;

/* ---------------- a log: a row for each record ---------------- */

const raw = (c: Col, i: number): string => {
  const w = squash(c.raw[i] ?? "");
  return !w || (isGap(w) && !/^(?:no|n|none)$/i.test(w)) ? "" : w;
};
/** Marks out of five, or how far somebody agrees: a 1 there is no yes. */
const scored = (v: Set<string>): boolean => {
  const n = [...v].filter((w) => /^\d+$/.test(w));
  return n.length > 2 && n.some((w) => Number(w) > 1);
};
type Stage = { c: Col; from: number[]; pass: number[] };
/** The chain of columns in which each one lets through only some of those the last one did. */
export function logOf(t: Table, rowsAre = "rows"): Sifted | null {
  if (t.n < 10) return null;
  const all = kept(t),
    cols = t.cols.filter(
      (c) =>
        !c.made &&
        c.type !== "date" &&
        (() => {
          const v = new Set<string>();
          for (const i of all) {
            const w = raw(c, i);
            if (w) v.add(w.toLowerCase());
            if (v.size > 6) return false;
          }
          return v.size > 0 && !scored(v);
        })(),
    );
  if (cols.length < 2 || cols.length > 24) return null;
  // Every cell is read once, as the same few words stand in it all the way down, and a wide table of ticks is asked about many times.
  type Read = { ok: Uint8Array; none: Uint8Array; bad: boolean };
  const reads = new Map<Col, Read>();
  for (const c of cols) {
    const bad = BAD.test(c.name),
      ok = new Uint8Array(t.n),
      none = new Uint8Array(t.n),
      known = new Map<string, [number, number]>();
    for (const i of all) {
      const cell = c.raw[i] ?? "";
      let k = known.get(cell);
      if (!k) {
        const w = raw(c, i);
        k = [Number(bad ? !w || (NEG.test(w) && !/^(?:excl|reject|removed|withdr|dropped|lost)/i.test(w)) : POS.test(w)), Number(!w)];
        known.set(cell, k);
      }
      ok[i] = k[0];
      none[i] = k[1];
    }
    reads.set(c, { ok, none, bad });
  }
  const step = (P: number[], c: Col, first: boolean): number[] | null => {
    const { ok, none, bad } = reads.get(c)!;
    if (!first) {
      // Those who were out already have nothing here, or another no. Two answers with nothing to do with one another would let some of them back in.
      const I = new Uint8Array(t.n);
      for (const i of P) I[i] = 1;
      let empty = true,
        back = false,
        n = 0;
      for (const i of all)
        if (!I[i]) {
          n++;
          if (!none[i]) empty = false;
          if (ok[i]) back = true;
          if (back && !empty) return null;
        }
      if (!empty && (bad || (1 - P.filter((i) => ok[i]).length / P.length) ** n > 0.02)) return null;
    }
    if (!bad && P.some((i) => none[i])) return null;
    const Q = P.filter((i) => ok[i]);
    return Q.length && Q.length < P.length ? Q : null;
  };
  let best: Stage[] = [],
    asked = 0;
  const walk = (P: number[], done: Stage[], from: number) => {
    if (done.length > best.length) best = done;
    for (let k = from; k < cols.length && asked < 600; k++) {
      asked++;
      const Q = step(P, cols[k]!, !done.length);
      if (Q) walk(Q, [...done, { c: cols[k]!, from: P, pass: Q }], k + 1);
    }
  };
  walk(all, [], 0);
  if (best.length < 2 || best.length > 7) return null;
  const review = best.filter((s) => REVIEW.test(say(t, s.c))).length > 1,
    used = new Set(best.map((s) => s.c)),
    last = best.at(-1)!,
    steps = [review ? "found" : "at the start"],
    ways: Way[] = [];
  best.forEach((s, at) => {
    const name = say(t, s.c),
      I = new Set(s.pass),
      out = s.from.filter((i) => !I.has(i)),
      values = new Set(out.map((i) => raw(s.c, i).toLowerCase())),
      dup = /duplicat/i.test(name);
    // Its reasons stand in a column of their own, filled for those who went and for nobody else.
    const why = t.cols.find(
        (c) =>
          !used.has(c) &&
          !c.made &&
          !c.num &&
          s.pass.every((i) => !raw(c, i)) &&
          out.filter((i) => raw(c, i)).length >= Math.max(2, out.length * 0.5) &&
          new Set(out.map((i) => raw(c, i))).size <= 14,
      ),
      by = new Map<string, number[]>(),
      plain = dup ? "duplicates" : /title|abstract/i.test(name) ? `out on ${soft(name)}` : BAD.test(name) ? soft(name) : `stopped at ${steps[at]!}`;
    for (const i of out) {
      const w =
          (why && raw(why, i)) ||
          (values.size > 1 && raw(s.c, i) && !/^(?:no|n|0|false)$/i.test(raw(s.c, i)) && !(why && /^excl|^reject/i.test(raw(s.c, i)))
            ? raw(s.c, i)
            : ""),
        k = w ? soft(w) : why && by.size ? "no reason given" : plain;
      by.set(k, [...(by.get(k) ?? []), i]);
    }
    const list = [...by].sort((a, b) => b[1].length - a[1].length);
    if (list.length > 7) {
      const rest = list.splice(6);
      list.push([`${rest.length} other reasons`, rest.flatMap((q) => q[1])]);
    }
    for (const [n, rows] of list) ways.push({ name: ways.some((w) => w.name === n) ? `${n}, at ${soft(name)}` : n, at, n: rows.length, rows });
    steps.push(
      dup
        ? "after duplicates"
        : /title|abstract/i.test(name)
          ? "to read in full"
          : review && s === last
            ? "in the review"
            : BAD.test(name)
              ? "still in"
              : /\b(?:incl|pass|accept|eligible)/i.test(raw(s.c, s.pass[0]!)) && !/(?:ed|n)$/i.test(name)
                ? `past ${soft(name)}`
                : soft(name),
    );
  });
  ways.push({ name: steps.at(-1)!, at: best.length, n: last.pass.length, rows: last.pass });
  return { steps: apart(steps), ways };
}
/** A month, a feast and a day keep their capital. */
const soft = (w: string): string =>
  /^(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\b|^(?:mon|tues|wednes|thurs|fri|satur|sun)day|^(?:easter|christmas|autumn|spring) ?(?:term)?$/i.test(
    w,
  ) && /^[A-Z]/.test(w)
    ? w
    : low(w);
/** What a review's log heads its columns with, where it has two or more of them: "dup", "ti", "ab" and "ft". */
const SHORT: Record<string, string> = {
  dup: "duplicate",
  dups: "duplicates",
  dupe: "duplicate",
  ti: "title",
  ab: "abstract",
  abs: "abstract",
  tiab: "title and abstract",
  ft: "full text",
};
const say = (t: Table, c: Col): string => {
  const short = (q: Col) => SHORT[q.name.trim().toLowerCase()];
  return (
    (t.cols.filter(short).length > 1 && short(c)) || squash(sayCol(t, c.name).replace(/_/g, " ")).replace(/^title abstract$/i, "title and abstract")
  );
};
/** No two counts are called the same. */
const apart = (names: string[]): string[] => names.map((n, i) => (names.indexOf(n) < i ? `${n}, again` : n));

/* ---------------- a table of stages ---------------- */

const STAGE = /\b(?:stages?|steps?|phases?|funnel|rounds?|points?|remaining|still in)\b/i;
export function stagesOf(t: Table): Sifted | Odd | null {
  const name = t.cols.find((c) => !c.made && (c.type === "label" || (c.type === "group" && !c.num)));
  if (!name) return null;
  const rows = kept(t).filter((i) => squash(name.raw[i] ?? ""));
  if (rows.length < 3 || rows.length > 16 || new Set(rows.map((i) => name.raw[i])).size < rows.length) return null;
  const nums = t.cols.filter(
      (c) =>
        !c.made &&
        !!c.num &&
        c.type !== "date" &&
        c.unit !== "%" &&
        !/%|per ?cent|share|rate/i.test(c.name) &&
        rows.filter((i) => has(c, i)).length >= rows.length - 1 &&
        rows.every((i) => !has(c, i) || (c.num![i]! >= 0 && Number.isInteger(c.num![i]!))),
    ),
    whole = nums.find((c) => rows.every((i) => has(c, i)));
  if (!whole) return null;
  // Who went stands beside who was there: each count is the last less those.
  const V = rows.map((i) => whole.num![i]!),
    words = rows.map((i) => clean(name.raw[i]!)),
    gone = nums.find((c) => c !== whole && OUT.test(`${c.name} ${c.say ?? ""}`)) ?? nums.find((c) => c !== whole);
  if (gone && !words.slice(1).some((w) => OUT.test(w))) {
    const G = rows.map((i) => (has(gone, i) ? gone.num![i]! : 0)),
      a = V.every((v, k) => !k || v === V[k - 1]! - G[k - 1]!),
      b = V.every((v, k) => !k || v === V[k - 1]! - G[k]!);
    if ((a || b) && G.filter(Boolean).length > 1) {
      const why = t.cols.find((c) => c !== name && !c.made && !c.num && /reason|why|because|note/i.test(c.name)),
        W = (k: number) => (why ? squash(why.raw[rows[a ? k : k + 1]!] ?? "") : ""),
        ways = V.slice(1).flatMap((v, k): Way[] =>
          V[k]! > v ? [{ name: W(k) && !isGap(W(k)) ? soft(W(k)) : `stopped at ${words[k]!}`, at: k, n: V[k]! - v }] : [],
        );
      return settle(words, ways, V.at(-1)!);
    }
    if (OUT.test(`${gone.name} ${gone.say ?? ""}`) && V.every((v, k) => !k || v <= V[k - 1]!)) {
      const w = [0, 1].map((d) => V.findIndex((v, k) => k > 0 && v !== V[k - 1]! - G[k - 1 + d]!)),
        k = Math.max(...w);
      if (k > 0 && G.filter((g, i) => i && (V[i] === V[i - 1]! - g || V[i] === V[i - 1]! - G[i - 1]!)).length)
        return { had: V[k - 1]!, gone: [G[w[0] === k ? k - 1 : k]!], says: V[k]! };
    }
  }
  return walked(words, V, STAGE.test(`${name.name} ${name.say ?? ""} ${t.caption ?? ""} ${whole.name}`));
}
const clean = (w: string): string =>
  soft(
    squash(w)
      .replace(/\s*\(n\s*=?\s*\)?$/i, "")
      .replace(/[:.]$/, "")
      .replace(/^\d+[.)]\s+/, ""),
  );
/** Names and counts one under another, those who stayed and those who went mixed. `known`: the table says that these are stages. */
function walked(words: string[], V: number[], known: boolean): Sifted | Odd | null {
  let cur = V[0]!,
    sure = 0,
    told = false,
    loose = 0;
  if (cur < 1) return null;
  const steps = [words[0]!],
    ways: Way[] = [],
    way = (k: number): Way => ({ name: words[k]!, at: steps.length - 1, n: V[k]! });
  // "Left out 48", and under it the reasons that come to 48: how many rows they are.
  const parts = (k: number): number => {
    let n = 0,
      j = k + 1;
    while (j < V.length && n < V[k]!) n += V[j++]!;
    return n === V[k]! && j - k > 2 ? j - k - 1 : 0;
  };
  // Those who went, as far as the count that is left once they are taken off. The sums settle which rows they are, whatever they are called.
  const run = (k: number): { ways: Way[]; to: number } | null => {
    const L: Way[] = [];
    let sum = 0;
    for (let j = k; j < Math.min(V.length, k + 12); ) {
      const n = parts(j);
      if (n) L.push(...Array.from({ length: n }, (_, i) => way(j + 1 + i)));
      else L.push(way(j));
      sum += V[j]!;
      j += n + 1;
      if (sum > cur) return null;
      if (j < V.length && V[j] === cur - sum) return { ways: L, to: j };
    }
    return null;
  };
  for (let k = 1; k < V.length; k++) {
    const r = run(k);
    if (r) {
      sure++;
      told ||= r.ways.some((w) => OUT.test(w.name));
      ways.push(...r.ways);
      k = r.to;
    } else if (V[k]! > cur) return null;
    else if (V[k] === cur && !OUT.test(words[k]!)) continue;
    else if (OUT.test(words[k]!)) {
      // The last of them went and nobody says how many that left. Or the count after them is another than it should be.
      const L: Way[] = [];
      let j = k,
        sum = 0;
      while (j < V.length && OUT.test(words[j]!)) {
        const n = parts(j);
        if (n) L.push(...Array.from({ length: n }, (_, i) => way(j + 1 + i)));
        else L.push(way(j));
        sum += V[j]!;
        j += n + 1;
      }
      if (sum > cur) return null;
      if (j < V.length) return sure ? { had: cur, gone: V.slice(k, j).length > 1 ? L.map((w) => w.n) : [V[k]!], says: V[j]! } : null;
      ways.push(...L);
      steps.push("left at the end");
      cur -= sum;
      break;
    } else {
      loose++;
      ways.push({ name: `stopped at ${steps.at(-1)!}`, at: steps.length - 1, n: cur - V[k]! });
    }
    steps.push(words[k]!);
    cur = V[k]!;
  }
  // Two sums that come out are no accident. One is, now and then, in any list that runs down.
  if (steps.length < 3 || (!known && (loose > 0 || (sure < 2 && !(sure && told))))) return null;
  return settle(steps, ways, cur);
}
function settle(steps: string[], all: Way[], end: number): Sifted | null {
  const ways = all.filter((w) => w.n > 0);
  // A count that nobody left before is the same people under another name.
  const at = [...new Set(ways.map((w) => w.at))].sort((a, b) => a - b);
  if (at.length < 2) return null;
  const names = [steps[at[0]!]!, ...at.slice(1).map((k) => steps[k]!), steps.at(-1)!],
    out: Way[] = [];
  for (const w of ways)
    if (w.n > 0)
      out.push({
        ...w,
        at: at.indexOf(w.at),
        name: out.some((q) => q.name === w.name) ? `${w.name}${/^read\b/.test(steps[w.at]!) ? " once" : ", after"} ${steps[w.at]!}` : w.name,
      });
  const last = names.at(-1)!;
  return { steps: apart(names), ways: [...out, { name: out.some((q) => q.name === last) ? `${last} at the end` : last, at: at.length, n: end }] };
}

/* ---------------- the write-up's own sentences ---------------- */

type Token = {
  v: number;
  at: number;
  end: number;
  /** The sentence, or the row of a table, it stands in. */ s: string;
  from: number;
  row?: string;
  out: boolean;
  stay: boolean;
};
/** Every whole number with the words that say what it is: those before it back to the last number, or the few that follow it. */
function tokens(text: string): Token[] {
  const lines: { s: string; from: number }[] = [];
  for (const m of text.matchAll(/[^\n]+/g)) {
    if (/^\s*\|/.test(m[0])) lines.push({ s: m[0], from: m.index });
    else if (!/^#/.test(m[0])) for (const q of m[0].matchAll(/.+?(?:[.!?](?=\s)|$)/g)) lines.push({ s: q[0], from: m.index + q.index });
  }
  return lines.flatMap(({ s, from }) => {
    const cells = /^\s*\|/.test(s) ? s.split("|").map(squash).filter(Boolean) : null,
      W: Written[] = written(s).filter((w) => Number.isInteger(w.v) && w.v >= 0 && !w.unit && !/^(?:19|20)\d\d$/.test(w.text));
    let last = 0,
      theirs = "";
    return W.map((w, k): Token => {
      // "After removing 71 duplicates, 313 were screened": the duplicates are the 71, and no word on the 313.
      // "19 withdrew and 8 moved away" goes on with what was said of the 19.
      const between = s.slice(last, w.at),
        own = k && !cells ? between.slice(theirs.length) : between,
        anew =
          !!own.trim() &&
          (OUT.test(own) || STAY.test(own) || /\b(?:so|which|then|I|we)\b/.test(own) || /^[^,;:.(]{0,60}?\b(?:were|was|are)\b/i.test(s.slice(w.end))),
        before = anew ? own : between,
        rest = s.slice(w.end, W[k + 1]?.at ?? s.length),
        after = /^[^,;:.(]*?(?=\s(?:and|but|which|so|then|to)\s|[,;:.(]|$)/.exec(rest)?.[0] ?? "";
      last = w.end;
      theirs = after;
      const row = cells ? cells.find((c) => /[a-z]{2}/i.test(c)) : undefined,
        near = row ?? (OUT.test(before) || STAY.test(before) ? before : after);
      const lastOut = lastAt(OUT, near),
        lastStay = lastAt(STAY, near);
      return {
        v: w.v,
        at: from + w.at,
        end: from + w.end,
        s,
        from,
        ...(row ? { row } : {}),
        out: lastOut >= 0 && lastOut >= lastStay,
        stay: lastStay > lastOut,
      };
    });
  });
}
const lastAt = (re: RegExp, s: string): number => {
  let k = -1;
  for (const m of s.matchAll(new RegExp(re.source, "gi"))) k = m.index;
  return k;
};
/** The longest run of counts in the text where each is the last less those who went, and how it is said there. */
export function proseOf(text: string, names: ReadonlyMap<number, string> = new Map()): Sifted | Odd | null {
  const T = tokens(text).slice(0, 160);
  type Leg = { from: number; to: number; outs: number[] };
  let best: Leg[] = [],
    odd: Odd | null = null;
  const next = (i: number): Leg | null => {
    const c = T[i]!.v;
    for (let j = i + 1; j < Math.min(T.length, i + 16); j++) {
      const b = T[j]!;
      if ((b.out && !b.stay) || b.v >= c) continue;
      const gap = c - b.v;
      // The ones who went may be told before what was left or straight after it, in one number or in a few that stand together.
      for (let a = i + 1; a < Math.min(T.length, j + 5); a++) {
        if (a === j) continue;
        let n = 0;
        const outs: number[] = [];
        for (let q = a; q < Math.min(T.length, a + 8) && n < gap; q++) {
          if (q === j || !T[q]!.out) break;
          n += T[q]!.v;
          outs.push(q);
        }
        if (n === gap) return { from: i, to: j, outs };
      }
    }
    return null;
  };
  for (let i = 0; i < T.length; i++) {
    if (T[i]!.out || T[i]!.v < 12) continue;
    const legs: Leg[] = [];
    for (let k = i; ; ) {
      const l = next(k);
      if (!l) break;
      legs.push(l);
      k = l.to;
    }
    const big = (q: Leg[]) => (q.length ? T[q[0]!.from]!.v : 0);
    if (legs.length > best.length || (legs.length === best.length && big(legs) > big(best))) best = legs;
  }
  if (best.length) {
    const at = best.at(-1)!.to,
      c = T[at]!.v,
      o = T.slice(at + 1, at + 6).find((q) => q.out),
      b = o && T.slice(T.indexOf(o) + 1, T.indexOf(o) + 14).find((q) => q.stay && q.v < c);
    if (o && b && b.v !== c - o.v && o.v < c && Math.abs(b.v - (c - o.v)) <= Math.max(3, c * 0.1)) odd = { had: c, gone: [o.v], says: b.v };
  }
  if (odd) return odd;
  if (best.length < 2) return null;
  // Past four counts, a step that hardly anybody left at is told with the next: "5 couldn't be got" beside the reasons for the rest.
  const legs = best.map((l) => ({ to: l.to, outs: [l.outs] }));
  while (legs.length > 3) {
    const from = (k: number) => T[k ? legs[k - 1]!.to : best[0]!.from]!.v,
      k = legs
        .slice(0, -1)
        .map((l, i) => ({ i, q: (from(i) - T[l.to]!.v) / from(i) }))
        .filter((q) => q.q < 0.1)
        .sort((a, b) => a.q - b.q)[0]?.i;
    if (k === undefined) break;
    legs[k + 1]!.outs.unshift(...legs[k]!.outs);
    legs.splice(k, 1);
  }
  const heads = [T[best[0]!.from]!, ...legs.map((l) => T[l.to]!)],
    steps: string[] = [],
    ways: Way[] = [],
    review = (text.match(new RegExp(REVIEW.source, "gi")) ?? []).length > 2 && /duplicat/i.test(text);
  legs.forEach((l, at) => {
    for (const outs of l.outs)
      for (const q of outs) {
        const o = T[q]!;
        // "I excluded 48. The reasons were": the rows after it that come to 48.
        let n = 0,
          j = q + 1;
        while (j < T.length && n < o.v && (T[j]!.row || T[j]!.s === T[q + 1]!.s)) n += T[j++]!.v;
        const parts = outs.length === 1 && n === o.v && j - q > 2 ? T.slice(q + 1, j) : null;
        if (parts) for (const p of parts) ways.push({ name: names.get(p.v) ?? (p.row ? soft(p.row) : reason(p)), at, n: p.v });
        else ways.push({ name: names.get(o.v) ?? reason(o), at, n: o.v });
      }
  });
  heads.forEach((h, k) => {
    steps.push(
      names.get(h.v) ??
        (review && k === 0
          ? "found"
          : called(h, k === 0 ? "" : (ways.filter((w) => w.at === k - 1).map((w) => w.name)[0] ?? ""), k === heads.length - 1, review)),
    );
  });
  return settle(apart(steps), ways, heads.at(-1)!.v);
}
/** Why one lot went, in the words that stand by its number: "104 were duplicates", "I couldn't get hold of 5". */
function reason(o: Token): string {
  const L = o.s,
    a = o.at - o.from,
    before = L.slice(0, a),
    after = L.slice(o.end - o.from).replace(/^\s+of (?:them|these|those)\b/i, "");
  if (/^\s*(?:were |was |are )?duplicat/i.test(after) || /duplicat[^,.;]*$/i.test(before)) return "duplicates";
  const verb =
    /\b(couldn['\u2019]?t [a-z]+(?: [a-z]+){0,2}|could not [a-z]+(?: [a-z]+){0,2}|didn['\u2019]?t [a-z]+(?: [a-z]+)?|withdrew|dropped out|refused|declined)\s*$/i.exec(
      before,
    )?.[1];
  if (verb) return soft(squash(verb)).replace(/ hold of$| of$/, "");
  const said =
    /^\s*(?:[a-z]+\s)?((?:were|was|had|did not|did(?:n['\u2019]?t)?|weren['\u2019]?t|had no|dropped|withdrew|moved|never|said|missed|left|gave|lost|refused|declined|stopped|failed|cancelled)\b[^,.;:()]*)/i.exec(
      after,
    )?.[1];
  if (said) {
    const w = squash(said.replace(/^(?:were|was) (?=[a-z])/i, "").replace(/\s(?:and|but|which|so|because|as|when|before|after)\s.*$/i, ""))
      .split(" ")
      .slice(0, 6)
      .join(" ");
    if (w) return soft(w);
  }
  const for1 = /^\s*(?:[a-z]+\s)?(?:for|because of|due to|as)\s([^,.;:()]+)/i.exec(after)?.[1];
  if (for1) return soft(squash(for1).split(" ").slice(0, 6).join(" "));
  if (/\b(?:title|abstract)/i.test(before)) return "out on title and abstract";
  return "left out";
}
/** What a count is of: "75 papers to read in full", or what had gone when it is told only as what was left. */
function called(h: Token, gone: string, last: boolean, review: boolean): string {
  const after = h.s.slice(h.end - h.from).replace(/^\s+(?:who|that|which|of (?:them|these|those))\b/i, ""),
    m = /^\s+([a-z][^,.;:()|]*)/i.exec(after),
    words = m ? squash(m[1]!.replace(/\s(?:and|but|which|that|who|so|because|as|when|in total|altogether|i|we)\s.*$/i, "")).split(" ") : [];
  const met = words.findIndex((w) =>
    /^(?:met|finished|completed|passed|came|stayed|went|got|reached|had|were|was|took|sent|returned|kept|joined)$/i.test(w),
  );
  if (gone && !(review && last) && met >= 0 && words.length - met >= 2)
    return words
      .slice(met, met + 6)
      .join(" ")
      .replace(/^(?:were|was) /, "")
      .replace(/ (?:to|the|a|of|in|at|for|by)$/, "");
  const to = words.indexOf("to");
  if (to > 0 && to < 3 && words.length - to >= 2) return words.slice(to, to + 5).join(" ");
  // "I read 45 in full."
  if (gone && !last && /^\s*(?:(?:papers|articles|studies|of them) )?in full\b/i.test(after)) return "read in full";
  if (!gone) return "at the start";
  if (review && last) return "in the review";
  if (last) return "left at the end";
  return gone === "duplicates" ? "after duplicates" : "still in";
}
/** The one question that puts a chain right. */
export const askOdd = (o: Odd): string =>
  `You had ${number(o.had)} and ${o.gone.map((n) => number(n)).join(" and ")} went, which leaves ${number(o.had - o.gone.reduce((a, b) => a + b, 0))}. Your work says ${number(o.says)}. Which number is right?`;
