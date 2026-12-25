import { colOf, type View } from "./choose";
import { DOWN, UP } from "./race";
import { has, type Table } from "./table";

/**
 * "Stride length grew over the ten laps", when it shortened for everybody. Nobody is named and no number is given, so
 * there is no row to hold it against, but the thing itself is drawn: where every line of it plainly went the other way
 * the sentence is false, and where every line plainly went as said it is true. Anything between, and it can't be told.
 */
const NOT = /\b(?:not|never|no|neither|none|nearly|almost|hardly|barely|while|whereas|but|then|before|until|although|though)\b|n['\u2019]t\b/i,
  /* A stretch of the run, whose ends aren't the run's. */ PART =
    /\b(?:from|since|after|till|between|by|at|early|late|later|first|last|middle|once|when|as|than|again)\b/i;
const words = (s: string) =>
  (s.replace(/_/g, " ").match(/\p{L}{4,}/gu) ?? []).map((w) =>
    w
      .toLowerCase()
      .replace(/ies$/, "y")
      .replace(/(?<=[a-z]{3})s$/, ""),
  );
export function wholeWay(t: Table, v: View, s: string): true | string | null {
  const x = colOf(t, v.x),
    y = colOf(t, v.y[0]),
    by = colOf(t, v.by);
  if (v.form !== "time" || v.y.length !== 1 || v.only.length || !x?.num || !y?.num || y.type !== "number" || / minus | change$/.test(y.name))
    return null;
  const up = UP.exec(s),
    down = DOWN.exec(s),
    said = up ?? down;
  if (!said || (up && down) || NOT.test(s)) return null;
  const head = words(s.slice(0, said.index)),
    drawn = new Set(words(y.name)),
    rows = new Set((by?.levels ?? []).flatMap(words));
  // The last word before the verb is what rose. "Swimmers with short strides grew" is about the swimmers.
  if (/\b(?:with|without|whose|who|that|having|using)\b/i.test(s.slice(0, said.index))) return null;
  if (!drawn.has(head.at(-1) ?? "") || head.some((w) => rows.has(w) && !drawn.has(w)) || PART.test(s.slice(said.index + said[0].length))) return null;
  const lines = new Map<number, Map<number, number[]>>();
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i] || !has(x, i) || !has(y, i)) continue;
    const k = by?.lv ? by.lv[i]! : 0,
      l = lines.get(k) ?? new Map<number, number[]>(),
      at = x.num[i]!;
    if (k < 0) continue;
    l.set(at, [...(l.get(at) ?? []), y.num[i]!]);
    lines.set(k, l);
  }
  const way = up ? 1 : -1,
    mean = (q: number[]) => q.reduce((a, b) => a + b, 0) / q.length,
    // How each line went beside what was said: 1 the same way, -1 the other way, 0 where it isn't plain.
    went = [...lines.values()].map((l) => {
      const r = [...l].sort((a, b) => a[0] - b[0]).map(([, q]) => mean(q));
      if (r.length < 3) return 0;
      const h = Math.floor(r.length / 2),
        range = Math.max(...r) - Math.min(...r);
      const d = r.at(-1)! - r[0]!,
        e = mean(r.slice(-h)) - mean(r.slice(0, h));
      return Math.abs(d) > range / 2 && d * e > 0 ? Math.sign(d) * way : 0;
    });
  if (!went.length) return null;
  if (went.every((q) => q < 0)) return `"${said[0]}", and every line went the other way`;
  // Said of the whole run and of nothing more, it is borne out by the lines, whatever word the write-up has for it.
  return went.every((q) => q > 0) &&
    !/\b(?:made|makes?|let|lets|had|helped|helps?|caused|sent|saw|got|kept|drove|because)\b/i.test(s.slice(0, said.index)) &&
    /^(?:\s+(?:over|across|during|through|throughout)\b[^,;]*)?$/i.test(s.slice(said.index + said[0].length))
    ? true
    : null;
}
