import type { Settled } from "./card";
import { cap } from "./simple";
import { squash } from "./num";
import type { Said, Sentence } from "./text";

/**
 * A title that sets one thing against another has to show both. "Feed mattered more than warmth"
 * over two feeds leaves the warmth out of sight, so the two numbers the write-up gives those two
 * things are drawn in place of the ones asked for. Where it gives none, the title goes.
 */
const VERB =
  "matters?|mattered|counts?|counted|helps?|helped|adds?|added|does|did|makes?|made|saves?|saved|costs?|gives?|gave|gets?|got|wins?|won|brings?|brought|raises?|raised|cuts?|moves?|moved|changes?|changed|affects?|affected|explains?|explained|takes?|took|loses?|lost|grows?|grew|sells?|sold|was|were|is|are|had|has";
const PLAIN =
  /^(?:the )?(?:rest|others?|any\w*(?: other| else)?|all(?: the)? (?:others?|rest)|before|after|either|each other|every\w*(?: other| else)?|it|its|half|ever|usual|normal|average|expected|chance|once|twice|a (?:half|third|quarter)|last \w+|i|we|you|they|people|that|this|those|these|what|when|most|most \w+|the other \w+|the (?:average|mean|middle|median|limit|target|goal|standard|guideline))\b/i;
export type Sides = { a: string; b: string; /** The first is the bigger, or the smaller. */ way: 1 | -1 };
/** The two things a title compares by their own size, named on each side of the "than". */
export function sidesOf(title: string): Sides | null {
  const t = squash(title.replace(/\{[^}]*\}/g, " ").replace(/[.!]$/, "")),
    q = new RegExp(
      `^(.{3,40}?)\\s(?:${VERB})\\b[^,;]*?\\b(more|less|fewer)\\b[^,;]*?\\sthan\\s+([^,;]{3,40}?)(?:\\s(?:did|does|do|was|were|is|are|had))?$`,
      "i",
    ).exec(t);
  if (!q || PLAIN.test(q[3]!) || /\d/.test(q[1]! + q[3]!)) return null;
  const tidy = (s: string) => cap(squash(s.replace(/^(?:the|a|an|my|our|using|having)\s+/i, "")));
  return { a: tidy(q[1]!), b: tidy(q[3]!), way: /more/i.test(q[2]!) ? 1 : -1 };
}
const SMALL = /^(?:the|and|with|without|from|more|less|than|for|our|their|its|was|were|did|does|that|this|into|over|under)$/;
export const roots = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2 && !SMALL.test(w))
    .map((w) => w.replace(/(?<=[a-z]{4})(?:ness|ing|ed|th|es|s|er)$/, "").slice(0, 5))
    .filter((w) => w.length > 2);
export const told = (s: Said): Sentence[] => s.where.filter((w) => !w.wary && w.under !== "table");
/** The clause a number stands in: "Keeping the shed warm added 0.9 g a day". */
const clause = (s: Said, w: Sentence): string => {
  const l = w.text.split(/[,;](?:\s|$)|\s(?:but|while|whereas|so|because)\s/);
  return l.find((c) => new RegExp(`(?<![\\d.,])${s.text.replace(/^\u2212/, "").replace(/[.*+?^${}()|\\]/g, "\\$&")}(?!\\d|[.,]\\d)`).test(c)) ?? "";
};
export const alike = (r: string[], w: string) => r.some((q) => q === w || (q.length > 3 && w.startsWith(q)) || (w.length > 3 && q.startsWith(w)));
/** The second of the two sides when nothing on the picture is called that: no mark, row, line or scale. */
export function outOfSight(title: string, names: string[]): string | null {
  const s = sidesOf(title);
  if (!s) return null;
  const r = names.flatMap(roots),
    b = roots(s.b),
    a = roots(s.a),
    own = b.filter((w) => !a.includes(w));
  if (!own.length) return null;
  return own.some((w) => alike(r, w)) ? null : s.b;
}
/** One stated number for each side, when the write-up gives each its own, in one unit and in the order the title says. */
export function bothSides(m: Settled, s: Sides, drawn: Said[]): [Said, Said] | null {
  const ra = roots(s.a),
    rb = roots(s.b),
    only = (l: string[], o: string[]) => l.filter((w) => !o.includes(w)),
    A = only(ra, rb),
    B = only(rb, ra);
  if (!A.length || !B.length) return null;
  const has = (t: string, l: string[]) => {
    const r = roots(t);
    return l.some((w) => alike(r, w));
  };
  const pool = m.said.filter((q) => q.role === "value"),
    of = (l: string[], o: string[]) =>
      pool.filter((q) =>
        told(q).some((w) => {
          const c = clause(q, w);
          return has(c, l) && !has(c, o);
        }),
      );
  // The gap between the two that were asked for is what the thing they are both kinds of makes: oats and barley are both feed.
  const gap =
    drawn.length === 2
      ? pool.filter((q) => !drawn.includes(q) && Math.abs(Math.abs(drawn[0]!.value - drawn[1]!.value) - Math.abs(q.value)) < 1e-6 && told(q).length)
      : [];
  const one = (l: Said[]) => (l.length === 1 ? l[0]! : undefined),
    a = one(of(A, B)) ?? one(gap),
    b = one(of(B, A)) ?? (a && !gap.includes(a) ? one(gap) : undefined);
  if (!a || !b || a === b || (a.unit ?? "") !== (b.unit ?? "") || !a.of !== !b.of || Math.sign(a.value - b.value) !== s.way) return null;
  return [a, b];
}
