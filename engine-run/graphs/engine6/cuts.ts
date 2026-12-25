import { round, withUnit } from "./num";
import { many } from "./reader";
import { has, sayCol, type Col, type Table } from "./table";
import { former, type Said } from "./text";

/**
 * The write-up's own numbers find the cut. A survey is two sets of answers against each other, and the
 * write-up joins answers its own way ("under 7 hours", "4 or 5 stars", "agree or strongly agree") and
 * divides one way round. Every way of joining neighbouring answers is tried, and one is kept only when it
 * gives back the shares or averages the write-up states and the same sentence names both sides of it.
 */
export type Cut = { x: string; y: string; share: boolean; meets: Said[]; score: number };
type Set1 = { a: number; b: number };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(
      (q) =>
        q.length > 2 &&
        ![
          "the",
          "and",
          "for",
          "you",
          "your",
          "how",
          "what",
          "where",
          "which",
          "who",
          "did",
          "does",
          "are",
          "was",
          "were",
          "have",
          "has",
          "with",
          "from",
          "this",
          "that",
          "often",
          "many",
          "much",
        ].includes(q),
    );
const stem = (q: string) => (q.length > 5 ? q.slice(0, Math.max(4, q.length - 3)) : q.length > 4 ? q.slice(0, 4) : q);
const inText = (q: string, low: string) => new RegExp(`\\b${esc(stem(q))}`).test(low);
const number = (n: number | string, low: string) => new RegExp(`(?<![\\d.])${esc(String(n))}(?![\\d%]|\\.\\d|\\s?%)`).test(low);
/** How far a level is named: its words, or its numbers. */
function seen(l: string, low: string): number {
  const w = wordsOf(l),
    d = l.match(/\d+(?:\.\d+)?/g) ?? [];
  if (!w.length && !d.length) return low.includes(l.toLowerCase()) ? 1 : 0;
  const got = w.filter((q) => inText(q, low)).length + d.filter((q) => number(q, low)).length;
  return got / (w.length + d.length);
}
/** The stretch of numbers a level covers: "5 to 6", "Under 5", "Over 9", "3". */
function reach(l: string): [number, number] | null {
  const d = (l.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (!d.length || d.length > 2) return null;
  if (d.length === 2) return d[0]! < d[1]! ? [d[0]!, d[1]!] : null;
  if (/under|less|below|up to|fewer|or younger|</i.test(l)) return [-Infinity, d[0]!];
  if (/over|more|above|\+|at least|or older|>/i.test(l)) return [d[0]!, Infinity];
  return [d[0]!, d[0]!];
}
/** Scales people answer on, from one end to the other. */
export const SCALES = [
  [
    "foundation year",
    "first year",
    "first years",
    "second year",
    "second years",
    "third year",
    "third years",
    "fourth year",
    "fourth years",
    "final year",
    "final years",
    "masters",
    "master's",
    "postgraduate",
    "postgraduates",
    "phd",
  ],
  [
    "strongly disagree",
    "disagree",
    "somewhat disagree",
    "slightly disagree",
    "neither",
    "neither agree nor disagree",
    "neutral",
    "unsure",
    "not sure",
    "don't know",
    "slightly agree",
    "somewhat agree",
    "agree",
    "strongly agree",
  ],
  ["never", "rarely", "hardly ever", "seldom", "sometimes", "occasionally", "often", "usually", "very often", "always"],
  ["very poor", "poor", "fair", "ok", "okay", "average", "good", "very good", "excellent"],
  ["very unhappy", "unhappy", "neutral", "happy", "very happy"],
  ["very dissatisfied", "dissatisfied", "neutral", "satisfied", "very satisfied"],
  ["very unlikely", "unlikely", "neutral", "likely", "very likely"],
  ["not at all", "a little", "slightly", "somewhat", "moderately", "quite", "a lot", "very", "extremely"],
  ["none", "very low", "low", "medium", "moderate", "high", "very high"],
  ["none", "tiny", "very small", "small", "medium", "middling", "average", "big", "large", "very big", "very large", "extra large", "huge"],
  ["short", "medium", "long", "very long"],
  ["mild", "moderate", "severe", "very severe"],
  ["light", "medium", "heavy", "very heavy"],
  ["slow", "medium", "fast", "very fast"],
];
/** Puts a question's answers in their own order: ranges from low to high, and shades of agreement from one end to the other. */
export function inTheirOrder(t: Table) {
  for (const c of t.cols) {
    if (c.type !== "group" || c.made || c.num || c.levels!.length < 3) continue;
    const r = c.levels!.map(reach),
      s = SCALES.find((q) =>
        c.levels!.every((l) =>
          q.includes(
            l
              .toLowerCase()
              .replace(/\u2019/g, "'")
              .trim(),
          ),
        ),
      ),
      at = s
        ? c.levels!.map((l) =>
            s.indexOf(
              l
                .toLowerCase()
                .replace(/\u2019/g, "'")
                .trim(),
            ),
          )
        : r.every((q) => q && !(q[0] === q[1]))
          ? r.map((q) => q![0])
          : r.filter((q) => q && q[0] !== q[1]).length > 1
            ? r.map((q, k) =>
                q
                  ? Math.max(q[0], -1e8)
                  : /^(over|more than|above)\b/i.test(c.levels![k]!)
                    ? 1e9
                    : /^(under|less than|below)\b/i.test(c.levels![k]!)
                      ? -1e8
                      : -1e9,
              )
            : null;
    if (!at || new Set(at).size < at.length) continue;
    const to = at.map((_, k) => k).sort((a, b) => at[a]! - at[b]!);
    c.lv = Int16Array.from(c.lv!, (v) => (v < 0 ? -1 : to.indexOf(v)));
    c.levels = to.map((k) => c.levels![k]!);
    c.ordered = true;
  }
}
type Split = { col: Col; lv: Int16Array; names: string[]; reach: ([number, number] | null)[]; ordered: boolean; numeric?: number };
const single = (q: Split) => q.reach.every((r) => r && r[0] === r[1]);
function named(q: Split, s: Set1, low: string): number {
  const L = q.names.length;
  if (s.a === s.b && q.numeric === undefined) {
    const r = q.reach[s.a];
    if (!r || (!wordsOf(q.names[s.a]!).length && r[0] === r[1])) return r ? (number(r[0], low) ? 1 : 0) : seen(q.names[s.a]!, low);
    return seen(q.names[s.a]!, low);
  }
  const lo = q.reach[s.a]?.[0],
    hi = q.reach[s.b]?.[1];
  if (lo !== undefined && hi !== undefined) {
    if (single(q))
      return number(lo, low) && number(hi, low)
        ? 1
        : s.a === 0 && new RegExp(`${esc(String(hi))} (?:or|and) (?:fewer|less|under|below|younger)|(?:up to|at most) ${esc(String(hi))}`).test(low)
          ? 1
          : s.b === L - 1 &&
              new RegExp(
                `${esc(String(lo))} (?:or|and) (?:more|over|above|older)|at least ${esc(String(lo))}|(?:over|more than|above) ${esc(String(lo - 1))}\\b`,
              ).test(low)
            ? 1
            : 0;
    if (s.a === 0)
      return new RegExp(
        `(?:under|less than|fewer than|below|up to|younger than)\\s+(?:the\\s+)?£?${esc(String(hi))}\\b|\\b${esc(String(hi))}\\s*\\w* (?:or|and) (?:less|fewer|under)`,
      ).test(low)
        ? 1
        : 0;
    if (s.b === L - 1)
      return new RegExp(
        `(?:over|more than|above|at least|older than)\\s+(?:the\\s+)?£?${esc(String(lo))}\\b|\\b${esc(String(lo))}\\s*\\w* (?:or|and) (?:more|over|above|older|up)|\\b${esc(String(lo))}\\+`,
      ).test(low)
        ? 1
        : 0;
    return number(lo, low) && number(hi, low) ? 1 : 0;
  }
  // "A large garden or bigger" names the end of an order by the group it starts at.
  if (q.ordered && s.a !== s.b) {
    const from = (l: string, way: string) =>
      new RegExp(
        `\\b${esc(l.toLowerCase())}\\b(?: [a-z]+){0,3} (?:or|and) (?:${way})\\b|\\bat (?:least|most) (?:an? )?${esc(l.toLowerCase())}\\b`,
      ).test(low);
    if (
      s.b === L - 1 &&
      from(q.names[s.a]!, "more|over|above|up|bigger|larger|higher|longer|better|worse|later|older|heavier|faster|stronger|beyond")
    )
      return 1;
    if (s.a === 0 && from(q.names[s.b]!, "less|under|below|down|smaller|lower|shorter|worse|earlier|younger|lighter|slower|weaker|fewer")) return 1;
  }
  let n = 0;
  for (let k = s.a; k <= s.b; k++) n += seen(q.names[k]!, low);
  return n / (s.b - s.a + 1);
}
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) || /^[A-Z] /.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
/** What a joined set is called, from its own levels and the noun the write-up puts after the number. */
function call(q: Split, s: Set1, said: Said[]): string {
  if (s.a === s.b && q.numeric === undefined) {
    const n = q.names[s.a]!;
    if (!/^\d+$/.test(n) || q.col.unit) return n;
    for (const x of said)
      for (const w of x.where) {
        const m = /\d ([a-z]{3,9}s)\b/.exec(w.low);
        if (m && inText(m[1]!, q.col.name.toLowerCase())) return `${n} ${n === "1" ? m[1]!.replace(/s$/, "") : m[1]}`;
      }
    return n;
  }
  const L = q.names.length,
    lo = q.reach[s.a]?.[0],
    hi = q.reach[s.b]?.[1];
  if (lo !== undefined && hi !== undefined) {
    const noun = (n: number) => {
        if (q.col.unit) return "";
        for (const x of said)
          for (const w of x.where) {
            const m = new RegExp(`(?<![\\d.])${esc(String(n))} ([a-z]{3,9}s)\\b`).exec(w.low);
            if (m) return ` ${m[1]}`;
          }
        return "";
      },
      n = (v: number) => withUnit(String(v), q.col.unit);
    if (single(q)) return `${s.b - s.a === 1 ? `${lo} or ${hi}` : `${lo} to ${hi}`}${noun(hi)}`;
    if (s.a === 0) return `Under ${n(hi)}${noun(hi)}`;
    if (s.b === L - 1) return `${n(lo)}${noun(lo)} or more`;
    return `${lo} to ${n(hi)}${noun(hi)}`;
  }
  const w = q.names.slice(s.a, s.b + 1);
  return w.length < 4 ? `${w.slice(0, -1).join(", ")} or ${lower(w[w.length - 1]!)}` : `${w[0]} to ${lower(w[w.length - 1]!)}`;
}
const runs = (n: number, ordered: boolean): Set1[] => {
  const out: Set1[] = [];
  for (let a = 0; a < n; a++) for (let b = a; b < n && (ordered || b - a < 2); b++) if (b - a < n - 1) out.push({ a, b });
  return out;
};
const LIKERT =
  /^(strongly |slightly |very |quite |not |never|rarely|sometimes|often|always|neither|neutral|agree|disagree|poor|fair|good|excellent)/i;

/** "Every day" is what a column called "daily" says. */
const often = (s: string) =>
  s.replace(/\b(?:every|each) (day|week|month|year|night|hour)\b/g, (q, w: string) => `${q} ${w === "day" ? "daily" : `${w}ly`}`);

/** Finds the cuts and adds their columns to the table. */
export function crossed(t: Table, said: Said[]): Cut[] {
  if (t.n < 12 || t.n > 200_000 || t.made || t.turnedInto) return [];
  const stated = said
    .filter((s) => s.role === "value" && (s.unit === "%" || !!s.of) && s.where.some((w) => w.under !== "table"))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 24);
  const groups = t.cols.filter((c) => c.type === "group" && !c.made && c.levels!.length > 1 && c.levels!.length <= 12).slice(0, 24),
    split = (c: Col): Split => ({
      col: c,
      lv: c.lv!,
      names: c.levels!,
      reach: c.levels!.map(reach),
      ordered: !!c.ordered || c.levels!.every((l) => !!reach(l)) || c.levels!.filter((l) => LIKERT.test(l)).length > 1,
    });
  // Each pair of questions is one pass over the rows, so a very long file is only tried on its first few.
  const splits = groups.slice(0, Math.floor(Math.sqrt(3e7 / t.n))).map(split);
  // A measured column is cut where the write-up cuts it: "people under 30", "runs of 5 km or more".
  for (const c of t.cols.filter((q) => q.type === "number" && !q.made && q.num)) {
    const at = new Set<number>();
    for (const s of said)
      for (const w of s.where)
        for (const m of w.low.matchAll(
          /(?:under|over|below|above|less than|more than|fewer than|at least|younger than|older than)\s+£?(\d+(?:\.\d+)?)|\b(\d+(?:\.\d+)?)\s*[a-z%£]* (?:or|and) (?:more|over|above|older|under|less|fewer|younger)\b/g,
        ))
          at.add(Number(m[1] ?? m[2]));
    for (const v of [...at].slice(0, 6)) {
      const lv = new Int16Array(t.n);
      let lo = 0,
        hi = 0;
      for (let i = 0; i < t.n; i++) {
        const x = c.num![i]!;
        lv[i] = Number.isNaN(x) || !t.keep[i] ? -1 : x < v ? 0 : 1;
        if (lv[i] === 0) lo++;
        else if (lv[i] === 1) hi++;
      }
      if (lo > 2 && hi > 2)
        splits.push({
          col: c,
          lv,
          names: ["below", "above"],
          reach: [
            [-Infinity, v],
            [v, Infinity],
          ],
          ordered: true,
          numeric: v,
        });
    }
  }
  type Found = { q: Split; sets: Set1[]; meets: Said[]; score: number; out?: { s: Split; set: Set1 }; m?: Col };
  const all: Found[] = [];
  const near = (s: Said) =>
    s.where
      .filter((w) => w.under !== "table")
      .slice(0, 4)
      .map((w) => ({ own: w.low, both: often(`${former(w)?.low ?? ""} ${w.low}`) }));
  const keep = (hits: { p: Said; set: Set1; ev: number }[]) => {
    const by = new Map<Said, (typeof hits)[number]>();
    for (const h of hits) {
      const b = by.get(h.p);
      if (!b || h.ev > b.ev || (h.ev === b.ev && h.set.b - h.set.a < b.set.b - b.set.a)) by.set(h.p, h);
    }
    const out: typeof hits = [];
    for (const h of [...by.values()].sort((a, b) => b.ev - a.ev))
      if (!out.some((o) => !(o.set.b < h.set.a || h.set.b < o.set.a) && !(o.set.a === h.set.a && o.set.b === h.set.b))) out.push(h);
    return out;
  };
  if (stated.length)
    for (const O of splits.filter((q) => q.numeric === undefined && q.names.length <= 8))
      for (const S of splits) {
        if (S.col === O.col) continue;
        const no = O.names.length,
          ns = S.names.length,
          c = Array.from({ length: ns + 1 }, () => new Float64Array(no + 1));
        for (let i = 0; i < t.n; i++) if (t.keep[i] && S.lv[i]! >= 0 && O.lv[i]! >= 0) c[S.lv[i]! + 1]![O.lv[i]! + 1]!++;
        for (let a = 1; a <= ns; a++) for (let b = 1; b <= no; b++) c[a]![b]! += c[a - 1]![b]! + c[a]![b - 1]! - c[a - 1]![b - 1]!;
        const box = (s: Set1, o: Set1) => c[s.b + 1]![o.b + 1]! - c[s.a]![o.b + 1]! - c[s.b + 1]![o.a]! + c[s.a]![o.a]!,
          sets = runs(ns, S.ordered);
        for (const o of runs(no, O.ordered)) {
          const yes = no === 2 && o.a === o.b && /^(yes|no|y|n|true|false)$/i.test(O.names[o.a]!),
            neg = yes && /^(no|n|false)$/i.test(O.names[o.a]!),
            hits: { p: Said; set: Set1; ev: number }[] = [];
          for (const p of stated)
            for (const s of sets) {
              const n = box(s, { a: 0, b: no - 1 }),
                k = box(s, o);
              if (n < 3) continue;
              if (p.of ? p.of !== n || p.value !== k : Math.abs(round((100 * k) / n, p.dp) - p.value) > 1e-9) continue;
              let ev = 0;
              for (const w of near(p)) {
                const q = wordsOf(sayCol(t, O.col.name)),
                  eo = yes
                    ? q.filter((z) => inText(z, w.both)).length >= Math.min(2, q.length) &&
                      /\b(not|never|no|none|without)\b|n['’]t\b/.test(w.own) === neg
                      ? 1
                      : 0
                    : Math.max(...[named(O, o, w.own), named(O, o, w.both) * 0.95]),
                  es = named(S, s, w.own);
                if (eo >= 0.6 && es >= 0.6) ev = Math.max(ev, eo + es);
              }
              if (ev) hits.push({ p, set: s, ev });
            }
          const got = keep(hits);
          if (!got.length || (got.length === 1 && got[0]!.ev < 1.9)) continue;
          all.push({
            q: S,
            sets: got.map((h) => h.set),
            meets: got.map((h) => h.p),
            score: got.reduce((a, h) => a + h.ev * h.p.weight * (h.p.of ? 1.2 : 1), 0) - 0.02 * (o.b - o.a),
            out: { s: O, set: o },
          });
        }
      }
  // The average of a measure on each side of the write-up's own cut.
  for (const S of splits)
    for (const m of t.cols.filter((q) => q.type === "number" && !q.made && q !== S.col).slice(0, 12)) {
      const ns = S.names.length,
        n = new Float64Array(ns + 1),
        x = new Float64Array(ns + 1);
      for (let i = 0; i < t.n; i++)
        if (t.keep[i] && S.lv[i]! >= 0 && has(m, i)) {
          n[S.lv[i]! + 1]!++;
          x[S.lv[i]! + 1]! += m.num![i]!;
        }
      for (let k = 1; k <= ns; k++) {
        n[k]! += n[k - 1]!;
        x[k]! += x[k - 1]!;
      }
      const hits: { p: Said; set: Set1; ev: number }[] = [],
        ps = said.filter((p) => p.role === "value" && !p.of && p.figs >= 1 && (p.unit ?? "") === (m.unit ?? "")).slice(0, 30);
      if (ps.length)
        for (const s of runs(ns, S.ordered)) {
          const one = s.a === s.b && S.numeric === undefined,
            sole = one ? wordsOf(S.names[s.a]!).filter((z) => !S.names.some((l, j) => j !== s.a && wordsOf(l).includes(z))) : [],
            k = n[s.b + 1]! - n[s.a]!;
          if (k < 3) continue;
          const v = (x[s.b + 1]! - x[s.a]!) / k;
          for (const p of ps)
            if (Math.abs(round(v, p.dp) - p.value) < 1e-9) {
              let ev = 0;
              for (const w of near(p)) {
                const es = sole.some((z) => new RegExp(`\\b${esc(z)}\\b`).test(w.own)) ? 1 : named(S, s, w.own);
                if (es >= (one || p.figs < 2 ? 1 : 0.6))
                  ev = Math.max(ev, es + (wordsOf(sayCol(t, m.name)).some((z) => inText(z, w.both)) ? 1 : 0.5));
              }
              if (ev) hits.push({ p, set: s, ev });
            }
        }
      const got = keep(hits);
      if (
        new Set(got.map((h) => h.set.a)).size > 1 &&
        got.some((h) => h.p.figs > 1) &&
        got.some((h) => got.some((o) => o !== h && o.p.where.some((w) => h.p.where.includes(w))))
      )
        all.push({ q: S, sets: got.map((h) => h.set), meets: got.map((h) => h.p), score: got.reduce((a, h) => a + h.ev * h.p.weight, 0), m });
    }
  all.sort((a, b) => b.score - a.score);
  const out: Cut[] = [],
    used = new Set<Said>();
  for (const f of all) {
    if (out.length > 2) break;
    if (f.meets.every((s) => used.has(s))) continue;
    f.meets.forEach((s) => used.add(s));
    // Answers nobody joined keep their own column. Otherwise each set the write-up names is a level, and what lies between them stays as it is.
    let x = f.q.col.name;
    if (f.q.numeric !== undefined || f.sets.some((s) => s.a !== s.b)) {
      const sets = f.sets.slice().sort((a, b) => a.a - b.a),
        uniq = sets.filter((s, i) => !i || s.a !== sets[i - 1]!.a),
        whole: Set1[] = [];
      let at = 0;
      for (const s of uniq) {
        if (s.a > at) whole.push({ a: at, b: s.a - 1 });
        whole.push(s);
        at = s.b + 1;
      }
      if (at < f.q.names.length) whole.push({ a: at, b: f.q.names.length - 1 });
      const levels = whole.map((s) => call(f.q, s, f.meets));
      x = free(t, `${sayCol(t, f.q.col.name)}, joined`);
      t.cols.push({
        name: x,
        short: f.q.col.short,
        say: sayCol(t, f.q.col.name),
        type: "group",
        dp: 0,
        raw: [],
        levels,
        ordered: true,
        lv: Int16Array.from(f.q.lv, (v) => (v < 0 ? -1 : whole.findIndex((s) => v >= s.a && v <= s.b))),
        gaps: f.q.col.gaps,
        made: `"${f.q.col.name}", joined into ${levels.map((l) => `"${l}"`).join(" and ")} as the write-up does`,
        from: f.q.col.name,
      });
    }
    if (f.m) {
      out.push({ x, y: f.m.name, share: false, meets: f.meets, score: f.score });
      continue;
    }
    const O = f.out!.s,
      set = f.out!.set,
      yes = O.names.length === 2 && set.a === set.b && /^(yes|no|y|n|true|false)$/i.test(O.names[set.a]!),
      had = t.cols.find((c) => c.tests?.on === O.col.name && !c.tests.not && c.tests.is === O.names[set.a] && set.a === set.b);
    if (had) {
      out.push({ x, y: had.name, share: true, meets: f.meets, score: f.score });
      continue;
    }
    if (yes && /^y|^t/i.test(O.names[set.a]!)) {
      O.col.tests = { on: O.col.name, is: O.names[set.a]!, not: false };
      out.push({ x, y: O.col.name, share: true, meets: f.meets, score: f.score });
      continue;
    }
    const is = yes ? `Not ${lower(sayCol(t, O.col.name))}` : call(O, set, f.meets),
      name = free(t, is);
    t.cols.push({
      name,
      short: O.col.short,
      type: "group",
      dp: 0,
      raw: [],
      levels: ["no", "yes"],
      ordered: true,
      lv: Int16Array.from(O.lv, (v) => (v < 0 ? -1 : v >= set.a && v <= set.b ? 1 : 0)),
      gaps: O.col.gaps,
      made: `yes where "${O.col.name}" is ${is}`,
      tests: { on: O.col.name, is, not: false },
    });
    out.push({ x, y: name, share: true, meets: f.meets, score: f.score });
  }
  return out;
}
const free = (t: Table, want: string) => {
  const w = want
    .replace(/[<>=!]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
  let n = w;
  for (let k = 2; t.cols.some((c) => c.name.toLowerCase() === n.toLowerCase()); k++) n = `${w.slice(0, 36)} ${k}`;
  return n;
};

/** Counts, shares or totals for each answer, as a small table of its own, where the write-up gives two of them or more. */
/** "Tick all that apply" in one cell, "Past papers; YouTube": the answers on offer, and who ticked each. Null for a column that holds one answer a row. */
function ticked(c: Col, idx: number[]): { levels: string[]; hits: number[] } | null {
  if (!["group", "text", "label"].includes(c.type) || c.made || c.num) return null;
  const told = /\b(?:all that apply|tick all|select all|choose all|check all)\b/i.test(c.name) || /tick all|all that|select all/i.test(c.short),
    full = idx.filter((i) => c.raw[i]?.trim()),
    cut = full.some((i) => c.raw[i]!.includes(";")) ? ";" : told ? "," : "";
  if (!cut || full.length < 12) return null;
  const sets = full.map((i) => [
      ...new Set(
        c.raw[i]!.split(cut)
          .map((q) => q.trim())
          .filter(Boolean),
      ),
    ]),
    n = new Map<string, number>();
  for (const s of sets) for (const q of s) n.set(q, (n.get(q) ?? 0) + 1);
  if (n.size < 3 || n.size > 12 || sets.filter((s) => s.length > 1).length < full.length * 0.15 || [...n.values()].filter((v) => v > 1).length < 3)
    return null;
  const l = [...n].sort((a, b) => b[1] - a[1]);
  return { levels: l.map((q) => q[0]), hits: l.map((q) => q[1]) };
}
/** `only` counts one column because it was asked for, whether or not the write-up gives the counts. */
export function summed(t: Table, id: () => string, said: Said[], only?: string): Table[] {
  if ((t.n < 12 && !only) || t.made || t.turnedInto) return [];
  const out: Table[] = [],
    idx = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i]);
  const asks = t.cols.flatMap((c): { g: Col; hits?: number[]; full?: number[] }[] => {
    const q = ticked(c, idx);
    return q
      ? [
          {
            g: {
              ...c,
              name:
                c.name
                  .replace(/\s*\([^)]*$/, "")
                  .replace(/\s*\([^)]*\)/g, "")
                  .trim() || c.name,
              type: "group" as const,
              levels: q.levels,
            },
            hits: q.hits,
            full: idx.filter((i) => c.raw[i]?.trim()),
          },
        ]
      : c.type === "group" && !c.made && !c.tests && c.levels!.length > 2 && c.levels!.length <= 12
        ? [{ g: c }]
        : [];
  });
  for (const { g, hits, full } of only ? asks.filter((q) => q.g.name === only) : asks) {
    const on = full ?? idx.filter((i) => g.lv![i]! >= 0),
      n = hits ?? g.levels!.map((_, k) => on.reduce((a, i) => a + (g.lv![i] === k ? 1 : 0), 0)),
      here = (l: string, s: Said) =>
        s.where.some(
          (w) =>
            w.under !== "table" &&
            (/\d/.test(l)
              ? number((l.match(/\d+(?:\.\d+)?/) ?? [l])[0], w.low.replace(s.text.toLowerCase(), " ")) && seen(l, w.low) >= 0.6
              : seen(l, w.low) >= 0.6),
        );
    const told = (v: number[], ok: (s: Said) => boolean) => {
      const hit = new Set<number>();
      let w = 0;
      for (const s of said)
        if (s.role === "value" && ok(s)) {
          const k = v.findIndex((x, j) => Math.abs(round(x, s.dp) - s.value) < 1e-9 && here(g.levels![j]!, s));
          if (k >= 0 && !hit.has(k)) {
            hit.add(k);
            w += s.weight;
          }
        }
      return { n: hit.size, w };
    };
    const pc = told(
        n.map((x) => (100 * x) / on.length),
        (s) => s.unit === "%",
      ),
      ct = told(n, (s) => !s.unit && (!s.of || s.of === on.length));
    type Q = { got: { n: number; w: number }; v: number[]; name: string; unit?: string; dp: number; how: string };
    const qs: Q[] = [];
    if (ct.n > 1 || only) qs.push({ got: ct, v: n, name: `Number of ${many(t.rowName)}`, dp: 0, how: "counted" });
    if (pc.n > 1 && !only)
      qs.push({
        got: pc,
        v: n.map((x) => (100 * x) / on.length),
        name: `Share of ${many(t.rowName)}`,
        unit: "%",
        dp: Math.max(
          0,
          ...said
            .filter((s) => s.unit === "%")
            .map((s) => s.dp)
            .filter((d) => d < 2),
        ),
        how: "counted",
      });
    if (!hits && !only)
      for (const m of t.cols.filter((c) => c.type === "number" && !c.made && c.num).slice(0, 12)) {
        const v = g.levels!.map((_, k) => on.reduce((a, i) => a + (g.lv![i] === k && has(m, i) ? m.num![i]! : 0), 0)),
          got = told(
            v,
            (s) =>
              s.figs > 1 &&
              (s.unit ?? "") === (m.unit ?? "") &&
              s.where.some((w) => /\btotal|altogether|in all|spent|sold|cost|took|made|sum\b/.test(w.low)),
          );
        if (got.n > 1) qs.push({ got, v, name: `Total ${lower(sayCol(t, m.name))}`, unit: m.unit, dp: m.dp, how: "added up" });
      }
    const best = qs.sort((a, b) => b.got.w - a.got.w)[0];
    if (!best) continue;
    const L = g.levels!,
      dp = best.dp;
    out.push({
      id: id(),
      from: t.from,
      n: L.length,
      cols: [
        { ...g, name: g.name, raw: [...L], num: undefined, levels: [...L], lv: Int16Array.from(L, (_, k) => k), gaps: 0 },
        {
          name: best.name,
          short: best.name,
          type: "number",
          unit: best.unit,
          dp,
          raw: best.v.map((x) => String(round(x, dp))),
          num: Float64Array.from(best.v, (x) => round(x, dp)),
          gaps: 0,
        },
      ],
      left: [],
      keep: new Uint8Array(L.length).fill(1),
      notes: [
        ...t.notes,
        `${on.length} ${many(t.rowName)}, ${best.how} for each answer to "${g.name}".${hits ? " One of them can count under several answers." : ""}`,
      ],
      rowName: hits ? "answer" : "group",
      made: true,
      summary: { of: on.length, rows: many(t.rowName), on: g.name, from: t.id },
      ...(hits ? {} : { holds: { n: on.length, what: t.rowName === "row" ? "reading" : t.rowName } }),
    });
  }
  return out;
}
