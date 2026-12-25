import { median, mean, numbers, squash, colOf, kept, has } from "./kit";
import { plainName } from "../num";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finds readings that came one after another, and what the write-up cuts them into: a film's shots scene by scene, or the chapters of two books with the last third
 * of each set against the rest. A list of people or samples has numbers down its side too, and stands in no order anybody could read along.
 */

/** Things that come one after another. A patient, a site or a sample is numbered and doesn't. */
const TURN =
    /\b(?:shots?|chapters?|pages?|scenes?|verses?|lines?|bars?|measures?|minutes?|laps?|overs?|balls?|trials?|attempts?|games?|rounds?|turns?|steps?|days?|weeks?|months?|hours?|sessions?|episodes?|paragraphs?|sentences?|questions?|frames?|innings|ends?|bouts?|nights?|flights?|orders?|sequence|issues?|deliver(?:y|ies)|poems?|tracks?|stanzas?|movements?|sections?|speech(?:es)?|strides?|breaths?|trips?|journeys?|shifts?|dives?|waves?|rall(?:y|ies))\b/i,
  WHO = /\b(?:id|participant|patient|subject|person|respondent|sample|specimen|site|plot|code|ref|student|pupil|player|customer)\b/i;
const tidy = (s: string): string => squash(plainName(s).replace(/[_./()#]/g, " "));

export type Span = { from: number; to: number; says: string };
const PART: Record<string, number> = { third: 3, half: 2, quarter: 4, fifth: 5 };
const RUN = /\b(first|opening|early|last|final|closing|later|latter|second|middle)\s+(third|half|quarter|fifth)\b/gi;
/** "Its last third": the stretch of the run the words speak of, as shares of the way along. */
export function stretchIn(text: string): Span | null {
  for (const q of text.matchAll(RUN)) {
    const n = PART[q[2]!.toLowerCase()]!,
      w = q[1]!.toLowerCase(),
      at = /^(?:first|opening|early)$/.test(w) ? 0 : w === "middle" ? (n === 3 ? 1 : -1) : w === "second" && n !== 2 ? -1 : n - 1;
    if (at < 0 || /^\s+of (?:all |the )?(?:people|pupils|students|patients|respondents)\b/i.test(text.slice(q.index + q[0].length))) continue;
    return { from: at / n, to: (at + 1) / n, says: `${w} ${q[2]!.toLowerCase()}` };
  }
  return null;
}
/** Whether step `i` of `n`, counted from nought, falls in it. Of 22 chapters the last third is 15 to 22. */
export const within = (s: Span, i: number, n: number): boolean => i + 1 > n * s.from + 1e-9 && i + 1 <= n * s.to + 1e-9;

export type Run = {
  kind: "parts" | "runs";
  /** What comes one after another ("shot"), and the column its numbers are in. */ x: Col;
  by: Col;
  y: Col;
  /** The number each reading is out of, and out of how many the rate is given: 8 uses in 3,149 words, for each 1,000. */ of?: Col;
  per?: number;
  span?: Span;
  mid: "median" | "average";
  rows: number[];
};
const group = (c: Col): boolean => !c.made && c.type === "group" && !c.num,
  word = (c: Col, i: number): string => squash(c.raw[i] ?? "");
/** How often the write-up gives these numbers, to the digits it wrote them with. */
const given = (text: string, vs: readonly number[]): number =>
  vs.filter((v) =>
    [...text.matchAll(/(?<![\d.,])\d+(?:\.(\d+))?(?![\d]|\.\d)/g)].some(
      (q) => (q[1]?.length ?? 0) > 0 && Math.abs(Number(q[0]) - v) <= 0.5 * 10 ** -q[1]!.length + 1e-9,
    ),
  ).length;
export const perOf = (text: string, c: Col): number | null => {
  const w = tidy(c.name).toLowerCase().split(" "),
    m = /\b(?:per|for (?:each|every)|in every) (\d[\d,]*) ([a-z]+)/gi;
  for (const q of text.matchAll(m)) {
    const n = Number(q[1]!.replace(/,/g, ""));
    if ([10, 100, 1000, 10000, 100000].includes(n) && w.some((x) => x.replace(/s$/, "") === q[2]!.toLowerCase().replace(/s$/, ""))) return n;
  }
  return null;
};
/** The values of each group, in the order they come. */
export function findRun(t: Table, m: Material): Run | null {
  if (t.n < 20 || t.n > 1500 || t.recast) return null;
  const text = m.wrote ?? m.text,
    all = kept(t),
    cs = numbers(t, 12),
    x = cs.find((c) => TURN.test(tidy(c.name)) && !WHO.test(tidy(c.name)) && all.every((i) => has(c, i) && Number.isInteger(c.num![i]!)));
  if (!x) return null;
  for (const by of t.cols.filter(group)) {
    const G = [...new Set(all.map((i) => word(by, i)))];
    if (G.length < 2 || G.length > 12 || G.some((g) => !g)) continue;
    const one = new Set(all.map((i) => x.num![i])).size === all.length,
      rows = [...all].sort((a, b) => (one ? 0 : G.indexOf(word(by, a)) - G.indexOf(word(by, b))) || x.num![a]! - x.num![b]!);
    if (one) {
      const cuts = rows.slice(1).filter((i, k) => word(by, i) !== word(by, rows[k]!)).length;
      if (cuts !== G.length - 1 || G.length < 3 || G.some((g) => all.filter((i) => word(by, i) === g).length < 3)) continue;
      const L = cs.filter((c) => c !== x && c.type !== "order" && !WHO.test(tidy(c.name)) && new Set(all.map((i) => c.num![i])).size > 8),
        mid = (c: Col, f: (v: number[]) => number) => G.map((g) => f(rows.filter((i) => word(by, i) === g && has(c, i)).map((i) => c.num![i]!)));
      const said = L.map((c) => ({
          c,
          md: given(text, mid(c, median)),
          av: given(text, mid(c, mean)),
        })).sort((a, b) => Math.max(b.md, b.av) - Math.max(a.md, a.av))[0],
        y = said && (Math.max(said.md, said.av) >= Math.min(3, G.length) ? said : null);
      // The order is worth seeing only where the write-up compares its stretches.
      if (!y || all.filter((i) => has(y.c, i)).length < all.length * 0.9) continue;
      return { kind: "parts", x, by, y: y.c, mid: y.md >= y.av && /\bmedians?\b/i.test(text) ? "median" : "average", rows };
    }
    if (G.length > 4 || new Set(all.map((i) => `${word(by, i)}|${x.num![i]}`)).size < all.length) continue;
    if (G.some((g) => all.filter((i) => word(by, i) === g).length < 9)) continue;
    const span = stretchIn(text),
      L = cs.filter((c) => c !== x && c.type !== "order" && !WHO.test(tidy(c.name)));
    if (!span || !L.length) continue;
    const whole = (g: string, n: Col, of: Col) => {
      const R = rows.filter((i) => word(by, i) === g && has(n, i) && has(of, i));
      return R.reduce((a, i) => a + n.num![i]!, 0) / R.reduce((a, i) => a + of.num![i]!, 0);
    };
    for (const into of L)
      for (const n of L) {
        const per = n === into ? null : perOf(text, into);
        if (
          per &&
          given(
            text,
            G.map((g) => per * whole(g, n, into)),
          ) >= 1
        )
          return { kind: "runs", x, by, y: n, of: into, per, span, mid: "average", rows };
      }
    if (L.length === 1) return { kind: "runs", x, by, y: L[0]!, span, mid: "average", rows };
  }
  return null;
}
export const sayOf = (t: Table, c: Col): string => {
  const w = colOf(t, c.name)?.say ?? tidy(c.name);
  return squash(w);
};
