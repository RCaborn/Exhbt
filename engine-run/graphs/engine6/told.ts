import { whereOf } from "./facts";
import { unitFactor, withUnit } from "./num";
import type { Fact } from "./recipe";
import { has, type Col, type Table } from "./table";
import type { Sentence } from "./text";

const WORDS: Record<string, number> = {
  five: 5,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  twelve: 12,
};
const N = `(\\d+(?:\\.\\d+)?|${Object.keys(WORDS).join("|")})`,
  U = "(milliseconds?|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|km|cm|mm|metres?|m|s|h|\u00b0C)",
  value = (t: string) => WORDS[t.toLowerCase()] ?? Number(t);
type Stretch = { lo: number; hi: number; name: string; near: string };

/**
 * The stretches of a run the write-up works with, and what it says of each: "between 80 and 96 cm charcoal averages 66", "the first 20 minutes after the
 * warm-up against the last 20". One is taken only where the file's own readings give the write-up's numbers back.
 */
export function toldOf(
  t: Table,
  x: Col,
  ys: Col[],
  sentences: readonly Sentence[],
  from: number,
): { facts: Fact[]; names: Record<string, string> } | null {
  if (!x.num || !x.unit || x.type === "date" || ys.some((c) => !c.num)) return null;
  const said = sentences.filter((s) => s.under !== "table").map((s) => s.text),
    text = said.join(" "),
    rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(x, i)),
    first = Math.min(...rows.map((i) => x.num![i]!)),
    last = Math.max(...rows.map((i) => x.num![i]!));
  const by = (u: string) =>
      unitFactor(
        u
          .toLowerCase()
          .replace(/^minutes?$|^mins?$/, "min")
          .replace(/^seconds?$|^secs?$/, "s")
          .replace(/^hours?$|^hrs?$/, "h")
          .replace(/^metres?$/, "m"),
        x.unit,
      ),
    stated = (s: string) =>
      [...s.matchAll(/(?<![\w.,])(\d[\d,]*(?:\.\d+)?)(?![\w.]*\d)/g)].map((m) => ({
        text: m[1]!,
        v: Number(m[1]!.replace(/,/g, "")),
        dp: (m[1]!.split(".")[1] ?? "").length,
      }));
  const inside = (c: Col, q: Stretch) =>
      rows.filter((i) => has(c, i) && x.num![i]! >= q.lo - 1e-9 && x.num![i]! <= q.hi + 1e-9).map((i) => c.num![i]!),
    mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
    gives = (v: number, w: { v: number; dp: number }) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9;
  const meant = (c: Col, q: Stretch) => {
    const v = inside(c, q);
    return v.length > 2 ? stated(q.near).find((w) => w.text.replace(/\D/g, "").length > 1 && gives(mean(v), w) && mine(c, w)) : undefined;
  };
  /** A number is a column's own where its sentence, or the start of the next, calls the column by name. */
  const mine = (c: Col, w: { text: string }) => {
    const own = (c.name.match(/[A-Za-z]{4,}/g) ?? []).filter((q) => !/^(?:mean|average|total|best)$/i.test(q)),
      names = (s: string, d: Col) => (d.name.match(/[A-Za-z]{4,}/g) ?? []).some((q) => new RegExp(`\\b${q}`, "i").test(s));
    return said.some(
      (s) =>
        stated(s).some((y) => y.text === w.text) &&
        own.some((q) => new RegExp(`\\b${q}`, "i").test(s)) &&
        (!ys.some((d) => d !== c && names(s, d)) ||
          s
            .split(/,\s+(?:and|but|while)\s+|;\s+/)
            .some((part) => stated(part).some((y) => y.text === w.text) && own.some((q) => new RegExp(`\\b${q}`, "i").test(part)))),
    );
  };
  const facts: Fact[] = [],
    names: Record<string, string> = {},
    add = (c: Col, q: Stretch, kind: "mean" | "min" | "max", w: { v: number; text: string }) => {
      const id = `F${from + facts.length + 1}`;
      facts.push({
        id,
        kind,
        table: t.id,
        cols: [c.name],
        where: whereOf([
          { col: x.name, op: ">=", value: String(q.lo) },
          { col: x.name, op: "<=", value: String(q.hi) },
        ]),
        value: w.v,
        text: withUnit(w.text, c.unit),
        from: "all",
      });
      names[id] = q.name;
    };
  // "Between 80 and 96 cm down".
  for (const [k, s] of said.entries())
    for (const m of s.matchAll(new RegExp(`\\b(?:between|from)\\s+${N}\\s*${U}?\\s*(?:and|to|-|\\u2013)\\s*${N}\\s*${U}\\b`, "gi"))) {
      const f = by(m[4]!);
      if (!f || facts.length) continue;
      const q: Stretch = { lo: value(m[1]!) * f, hi: value(m[3]!) * f, name: `${m[1]} to ${m[3]} ${m[4]}`, near: said.slice(k, k + 3).join(" ") };
      if (q.lo < first || q.hi > last || q.hi <= q.lo || (q.lo === first && q.hi === last) || !/\b(?:average|averag\w+|mean)\b/i.test(q.near))
        continue;
      const found = ys.map((c) => meant(c, q));
      if (!found.some(Boolean)) continue;
      ys.forEach((c, j) => {
        const w = found[j];
        if (w) return add(c, q, "mean", w);
        const all = rows.filter((i) => has(c, i)).map((i) => c.num![i]!),
          v = inside(c, q);
        for (const kind of ["max", "min"] as const) {
          const e = Math[kind](...v),
            n = stated(q.near).find((y) => y.v === e && mine(c, y));
          if (n && (e === Math[kind](...all) || /\blowest|highest|peak/i.test(q.near))) return add(c, q, kind, n);
        }
      });
    }
  if (facts.length) return { facts, names };
  // "The first 20 minutes after the warm-up with the last 20 minutes": where the warm-up ended is one of the write-up's own lengths.
  const a = new RegExp(`\\bfirst\\s+${N}[\\s-]${U}\\b((?: after the [a-z-]+)?)`, "i").exec(text),
    b = new RegExp(`\\b(?:last|final)\\s+${N}[\\s-]${U}\\b`, "i").exec(text),
    fa = a && by(a[2]!),
    fb = b && by(b[2]!);
  if (!a || !b || !fa || !fb) return null;
  const offs = [
      0,
      ...(a[3]
        ? [...text.matchAll(new RegExp(`\\b${N}[\\s-]${U}\\b`, "gi"))].flatMap((m) => {
            const f = by(m[2]!);
            return f ? [value(m[1]!) * f] : [];
          })
        : []),
    ],
    L = value(a[1]!) * fa,
    M = value(b[1]!) * fb;
  for (const o of offs) {
    const one: Stretch = { lo: first + o, hi: first + o + L, name: `First ${a[1]} ${a[2]}${a[3]}`, near: text },
      two: Stretch = { lo: last - M, hi: last, name: `Last ${b[1]} ${b[2]}`, near: text };
    if (one.hi >= two.lo) continue;
    const w = ys.map((c) => [meant(c, one), meant(c, two)] as const);
    if (!w.every((q) => q[0] && q[1])) continue;
    ys.forEach((c, j) => {
      add(c, one, "mean", w[j]![0]!);
      add(c, two, "mean", w[j]![1]!);
    });
    return { facts, names };
  }
  return null;
}

/** "One reading of 211 that can't be right": still in the averages the write-up gives, so it stays on the picture and is owned up to under it. */
export function doubted(cols: readonly Col[], n: number, sentences: readonly Sentence[]): string[] {
  return sentences.flatMap((s) =>
    [
      ...s.text.matchAll(
        /\b(?:one|a) (?:[a-z]+ ){0,2}(?:reading|value|result|measurement|figure) (?:of |at |was |, )?(\d[\d,]*(?:\.\d+)?)[^.;]{0,30}\b(?:(?:can(?:no|['\u2019])?t|can not|couldn['\u2019]t) (?:be|have been) (?:right|true|real|correct)|(?:is|was|must be) (?:wrong|a mistake|an error|impossible))/gi,
      ),
    ].flatMap((m) => {
      const v = Number(m[1]!.replace(/,/g, "")),
        c = cols.filter(
          (c) =>
            c.num &&
            Array.from({ length: n }, (_, i) => i).filter((i) => has(c, i) && c.num![i] === v).length === 1 &&
            (Array.from({ length: n }, (_, i) => i).every((i) => !has(c, i) || c.num![i]! <= v) ||
              Array.from({ length: n }, (_, i) => i).every((i) => !has(c, i) || c.num![i]! >= v)),
        );
      return c.length === 1 ? [`One reading, ${withUnit(m[1]!, c[0]!.unit)}, can\u2019t be right.`] : [];
    }),
  );
}
