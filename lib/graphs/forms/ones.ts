import type { Graph } from "@/components/graphs/draw/scene";
import type { Form } from "./types";

/**
 * One of a thing is said as one: "1 woman", "1 word heard", "1 more goal". The things are called what the graph's own columns, groups and
 * rows call them, in the plural, and every sentence a form gives goes through here, so no form has to think of it.
 */
const ODD: Record<string, string> = {
  women: "woman",
  men: "man",
  people: "person",
  children: "child",
  mice: "mouse",
  geese: "goose",
  feet: "foot",
  teeth: "tooth",
};
export const singularOf = (w: string): string =>
  ODD[w] ??
  (/(?:ss|us|is|series|species|news|less|does|sales|premises)$/.test(w) || !/s$/.test(w) || w.length < 4
    ? w
    : /[^aeiou]ies$/.test(w)
      ? w.replace(/ies$/, "y")
      : w.replace(/(ch|sh|x|ss)es$/, "$1").replace(/s$/, ""));
const HAD = new WeakMap<object, Set<string>>();
function things(g: Graph): Set<string> {
  const had = HAD.get(g.r);
  if (had) return had;
  const said = [...Object.values(g.r.names), ...Object.values(g.r.set ?? {}).flat(), ...g.data.cols.flatMap((c) => c.levels ?? [])],
    out = new Set<string>();
  for (const t of said) if (typeof t === "string") for (const w of t.toLowerCase().match(/[a-z]+/g) ?? []) if (singularOf(w) !== w) out.add(w);
  HAD.set(g.r, out);
  return out;
}
// "Set 1 dips north" is about set 1, and "one of 1 women" about one woman: a word before the 1 has to be one a count can follow.
const AFTER =
  "(?:^|[^\\sA-Za-z\\d]|\\b(?:and|or|with|has|had|have|gave|of|in|for|were|was|is|are|by|from|to|then|against|at|under|only|about|some|make|made|took|heard)\\b)";
const WAYS = new WeakMap<Set<string>, RegExp>();
const BE: Record<string, string> = { " were": " was", " are": " is", " have": " has" };
export function oneOf1(g: Graph, text: string): string {
  if (!/\b1 [a-z]/.test(text)) return text;
  const T = things(g);
  if (!T.size) return text;
  let by = WAYS.get(T);
  if (!by)
    WAYS.set(
      T,
      (by = new RegExp(
        `(${AFTER}\\s*)(?<![\\d.,\u2212\u2013/-]|\\d )1 ((?:(?!million|thousand|billion|in |of |to |and |or )[a-z-]+ ){0,2}?)(${[...T].join("|")})\\b( (?:were|are|have)\\b)?`,
        "gm",
      )),
    );
  return text.replace(by, (_, before: string, mid: string, word: string, be?: string) => `${before}1 ${mid}${singularOf(word)}${be ? BE[be] : ""}`);
}
/** What a mark says when it is pressed, one of a thing said as one. */
export const read1 = <R extends { title: string; rows: { text: string }[] }>(g: Graph, r: R): R => ({
  ...r,
  title: oneOf1(g, r.title),
  rows: r.rows.map((q) => ({ ...q, text: oneOf1(g, q.text) })),
});
/** A form whose every sentence says one of a thing as one. */
export const singly = (f: Form): Form => ({
  ...f,
  count: (g, short) => oneOf1(g, f.count(g, short)),
  speak: (g) => oneOf1(g, f.speak(g)),
  own: (g) => oneOf1(g, f.own(g)),
  press: (g, k) => read1(g, f.press(g, k)),
  table(g) {
    const t = f.table(g);
    return { ...t, rows: t.rows.map((r) => r.map((c, i) => (i ? oneOf1(g, c) : c))) };
  },
});
