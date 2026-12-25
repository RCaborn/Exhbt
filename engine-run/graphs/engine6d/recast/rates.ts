import { plainName, squash } from "../num";
import { agrees, saysOf } from "../forms/curve/shared";
import type { Reading } from "../recast";
import type { Col, Table } from "../table";
import { at, mean, own, text, wordsIn } from "./shared";

/**
 * A count and a size in every row, where the finding is the rate of a whole group: all its counts over all its words, people or hours. Every row is drawn at
 * its own rate, and each group has the rate of everything in it together. It is made only where those come to the write-up's own numbers, and where they tell
 * the rate of the sums from the average of the rates, it is the sums that have to agree.
 */
const PER =
    /\b(?:per|for every|in every|out of every|in each|for each)\s+(?:(\d[\d,]*|hundred|thousand|ten thousand|hundred thousand|million)\s+)?([a-z][a-z-]{2,})/gi,
  // "Three gulls an hour": the size is named after a number and what was counted.
  AN =
    /\d[\d,.]*\s+(?:[a-z][a-z-]*\s+){0,3}an?\s+(hour|minute|second|day|night|week|month|mile|kilometre|kilometer|km|metre|litre|hectare|acre|page|person|head)\b/gi,
  NUM: Record<string, number> = { hundred: 100, thousand: 1000, "ten thousand": 1e4, "hundred thousand": 1e5, million: 1e6 };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** What the write-up calls a group the file has in other letters: "Biologie" where it writes biology. Only the word beside that group's own number will do. */
export function calledIn(level: string, v: { v: number; dp: number }[], sentences: readonly string[]): string {
  const w = level.toLowerCase();
  if (
    sentences.some((s) => new RegExp(`(?<![\\p{L}])${w.replace(/[^\p{L}\d ]/gu, "\\$&")}(?![\\p{L}])`, "iu").test(s)) ||
    /[\s\d]/.test(w) ||
    w.length < 5
  )
    return level;
  const same = (q: string) => {
    let n = 0;
    while (n < q.length && n < w.length && q[n] === w[n]) n++;
    return n;
  };
  const near = sentences
    .filter((s) => v.some((q) => s.includes(q.v.toFixed(q.dp))))
    .flatMap((s) => s.toLowerCase().match(/[a-z]{4,}/g) ?? [])
    .filter((q) => same(q) >= 5 && same(q) >= Math.max(q.length, w.length) * 0.6);
  const all = [...new Set(near)];
  return all.length === 1 ? cap(all[0]!) : level;
}
/** What a heading counts, without the "n_" or "number of" in front of it. */
/** "Distracted, 1 to 7" is an answer on a scale, and no count of anything. */
const ANSWER = /\b(?:score|scale|rating|rank|level|grade|mark|reliance|agreement|likert)\b|\b\d\s?(?:to|-|\u2013)\s?\d{1,2}\b|out of \d/i;
const counted = (c: Col): string =>
  wordsIn(c.name.replace(/\([^)]*\)/g, " ")).replace(/^(?:n|no|num|number|count|total)(?:\s+of)?\s+(?=\p{L}{2})/iu, "");
const SHORT: Record<string, string> = {
  hr: "hour",
  hrs: "hour",
  h: "hour",
  min: "minute",
  mins: "minute",
  sec: "second",
  secs: "second",
  s: "second",
  km: "kilometre",
  ha: "hectare",
  m: "metre",
  l: "litre",
};
/** Whether the word after "per" is a column's own: hours in "hrs_fished". */
const names = (c: Col, word: string): boolean => {
  const one = (w: string) => (SHORT[w] ?? w).replace(/(?<=\w{3})e?s$/, ""),
    w = one(word);
  return (
    !!w &&
    [
      ...wordsIn(c.name)
        .toLowerCase()
        .split(/[\s/-]+/),
      (c.unit ?? "").toLowerCase(),
    ].some((q) => !!q && one(q) === w)
  );
};
type Rate = { a: Col; b: Col; by: Col; per: number; hits: { l: string; v: number; w: { v: number; dp: number } }[]; rows: number[]; said: string };
function rateOf(t: Table, m: Parameters<Reading>[0]): Rate | null {
  const T = text(m),
    says = saysOf(m).filter((w) => (w.dp > 0 || Math.abs(w.v) >= 10) && !/^(?:18|19|20)\d\d$/.test(w.text)),
    pers = [...T.matchAll(PER)]
      .map((q) => ({
        per: q[1] ? (NUM[q[1].toLowerCase()] ?? Number(q[1].replace(/,/g, ""))) : 1,
        word: q[2]!.toLowerCase(),
      }))
      .concat([...T.matchAll(AN)].map((q) => ({ per: 1, word: q[1]!.toLowerCase() }))),
    share = /%|\bper ?cent\b|\brates?\b|\bshare\b/i.test(T),
    list = [...pers.filter((p) => p.per >= 1), ...(share ? [{ per: 100, word: "" }] : [])].filter(
      (p, i, L) => L.findIndex((q) => q.per === p.per && q.word === p.word) === i,
    );
  if (!list.length) return null;
  const nums = t.cols.filter(
      (c) =>
        !c.made &&
        !!c.num &&
        !c.errorOf &&
        c.type !== "date" &&
        !/^(?:id|no\.?|#|year|month|week|day|age|rank|index)$/i.test(plainName(c.name)) &&
        !ANSWER.test(wordsIn(c.name)) &&
        !ANSWER.test(c.name),
    ),
    by = t.cols.filter((c) => {
      if (c.made || c.type === "date" || c.type === "number") return false;
      const L = new Set(c.raw.filter(Boolean));
      return L.size >= 2 && L.size <= 12 && L.size <= t.n / 3 && [...L].some((l) => /\p{L}{2}/u.test(l));
    });
  let best: Rate | null = null;
  for (const a of nums)
    for (const b of nums) {
      if (a === b) continue;
      const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => {
        const x = at(t, a, i),
          y = at(t, b, i);
        return x !== null && y !== null && x >= 0 && y > 0;
      });
      // A count is whole, and smaller than what it is counted in unless the write-up names that: several fish for each of the hours.
      const more = mean(rows.map((i) => a.num![i]!)) >= mean(rows.map((i) => b.num![i]!));
      if (rows.length < 8 || a.dp > 0 || (more && !list.some((p) => names(b, p.word)))) continue;
      for (const g of by) {
        if (g === a || g === b) continue;
        const L = [...new Set(rows.map((i) => g.raw[i] ?? "").filter(Boolean))],
          of = L.map((l) => rows.filter((i) => g.raw[i] === l));
        if (of.filter((r) => r.length >= 3).length < Math.max(2, L.length * 0.6)) continue;
        for (const p of list) {
          if (more && !names(b, p.word)) continue;
          // "Per 1,000 bed days" is about the column of bed days, or of nothing the file names in English.
          if (p.per === 100 && !p.word && rows.some((i) => a.num![i]! > b.num![i]!)) continue;
          const got = L.map((l, k) => {
              const r = of[k]!,
                sum = (r.reduce((n, i) => n + a.num![i]!, 0) / r.reduce((n, i) => n + b.num![i]!, 0)) * p.per,
                avg = mean(r.map((i) => (a.num![i]! / b.num![i]!) * p.per)),
                w = says.find((q) => agrees(sum, q) && (p.word || q.unit === "%" || (!q.unit && /\bper ?cent\b/i.test(q.s))));
              return { l, v: sum, w, other: !w && says.some((q) => agrees(avg, q)), apart: !!w && !agrees(avg, w) };
            }),
            hits = got.flatMap((q) => (q.w ? [{ l: q.l, v: q.v, w: q.w }] : []));
          // Half the groups at least, no two by one number, and at least one that the average of the rates wouldn't give.
          if (hits.length < 2 || hits.length < L.length / 2 || new Set(hits.map((h) => h.w.v)).size < hits.length || !got.some((q) => q.apart))
            continue;
          if (got.filter((q) => q.other).length >= hits.length) continue;
          // A write-up rounds its rates alike: 4.8 beside "14 fountains" is one rate and one count.
          if (new Set(hits.map((h) => h.w.dp)).size > 1) continue;
          if (!best || hits.length > best.hits.length) best = { a, b, by: g, per: p.per, hits, rows, said: p.word };
        }
      }
    }
  return best;
}
export const rates: Reading = (m) =>
  own(m).flatMap((t) => {
    if (t.from.kind === "doc-table" || t.n < 8 || t.n > 3000) return [];
    const r = rateOf(t, m);
    if (!r) return [];
    const S = m.sentences.map((s) => s.text),
      call = new Map<string, string>();
    for (const l of new Set(r.rows.map((i) => r.by.raw[i] ?? "").filter(Boolean)))
      call.set(
        l,
        cap(
          calledIn(
            l,
            r.hits.filter((h) => h.l === l).map((h) => h.w),
            S,
          ),
        ),
      );
    if (new Set(call.values()).size < call.size) for (const l of call.keys()) call.set(l, l);
    const A = counted(r.a),
      under = wordsIn(r.b.name.replace(/\([^)]*\)/g, " ")).toLowerCase(),
      // "Per 1,000 bed days" is the heading's own two words, and "hrs_fished" is hours.
      own1 = !r.said || (under.startsWith(r.said) && !under.split(" ").some((w) => SHORT[w])),
      B = own1 ? under : r.said,
      several = own1 || r.per > 1 || /s$/.test(B) ? B : B === "person" ? "people" : `${B}s`,
      name = cap(wordsIn(r.by.name)),
      pc = r.per === 100 && !r.said,
      what = pc ? `${A}, % of ${B}` : `${A} per ${r.per === 1 ? "" : `${r.per.toLocaleString("en-GB")} `}${B}`,
      gone = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0 && !r.rows.includes(i)).length,
      row = /^row$/i.test(t.rowName) ? "row" : t.rowName.toLowerCase(),
      heads = [name, cap(A), cap(wordsIn(r.b.name.replace(/\([^)]*\)/g, " ")))];
    if (new Set(heads).size < 3) return [];
    return [
      {
        from: t,
        head: heads,
        rows: r.rows.filter((i) => r.by.raw[i]).map((i) => [call.get(r.by.raw[i]!)!, r.a.raw[i]!, r.b.raw[i]!]),
        rowName: t.rowName,
        notes: [
          `Each ${row}'s rate is its own ${A.toLowerCase()} over its ${several}. Each line is all the ${A.toLowerCase()} over all the ${several}, as in the write-up, and not the average of the dots.`,
          ...(gone ? [`${gone === 1 ? `One ${row}` : `${gone} ${row}s`} left out, a number missing.`] : []),
          ...([...call].filter(([a, b]) => a.toLowerCase() !== b.toLowerCase()).length
            ? [
                `${squash(
                  [...call]
                    .filter(([a, b]) => a.toLowerCase() !== b.toLowerCase())
                    .map(([a, b]) => `"${a}" in the file is ${b.toLowerCase()}`)
                    .join(", "),
                )}.`,
              ]
            : []),
        ],
        offers: [
          {
            form: "boxes",
            parts: { name: heads[0]!, top: heads[1]!, under: heads[2]! },
            set: { way: "each", per: r.per, many: several, said: what, ...(pc ? { unit: "%" } : {}) },
            says: `each ${row}'s own ${what.toLowerCase()}, with every ${name.toLowerCase()}'s rate as a line`,
          },
        ],
      },
    ];
  });
