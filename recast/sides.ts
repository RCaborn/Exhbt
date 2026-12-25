import { monthOf, squash } from "../num";
import { written } from "../written";
import type { Reading } from "../recast";
import type { Col } from "../table";
import { at, mean, own, printed, round, text, wordsIn } from "./shared";

/**
 * A column for each place and a row for each month, where some places had something done to them and the rest did not. The finding is how the two sets moved,
 * and the file never says which is in which. The write-up does, by the average it gives for each set before and after: there is one way of parting the columns
 * that comes to all four.
 */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
  CAUSE = /\b(?:before|after|since|until|control|comparison|difference[- ]in[- ]difference\w*|introduced|started|changed)\b/i;
export const months = (days: number): number => {
  const d = new Date(days * 864e5);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
};
/** What the sentence that prints a set's averages calls the set: "in the control towns it went from 92.8 to 94.3". */
function named(T: string, a: number, b: number): string | null {
  for (const s of T.split(/(?<=[.!?;])\s+|\n+/)) {
    const w = written(s),
      i = w.findIndex(
        (q, k) => q.dp > 0 && Math.abs(q.v - round(a, q.dp)) < 1e-9 && w.slice(k + 1).some((r) => Math.abs(r.v - round(b, r.dp)) < 1e-9),
      );
    if (i < 0) continue;
    const before = s.slice(i ? w[i - 1]!.end : 0, w[i]!.at),
      q = [
        ...before.matchAll(
          /\b(?:in|for|at|among|across|with) (?:the |all |our |my )?((?:[a-z][\w-]*\s){1,3}?)(?=(?:the|it|they|this|that|went|rose|fell|moved|average[sd]?|mean|monthly|weekly|from|was|were|had|to)\b)/gi,
        ),
      ]
        .at(-1)?.[1]
        ?.trim();
    if (q && !/^(?:same|whole|first|last|other)$/i.test(q)) return q;
  }
  return null;
}
export const sides: Reading = (m) => {
  const T = text(m);
  if (!CAUSE.test(T)) return [];
  return own(m).flatMap((t) => {
    if (t.from.kind === "doc-table" || t.n < 8 || t.n > 400) return [];
    const d = t.cols.find((c) => !c.made && c.type === "date" && !!c.num),
      cs = t.cols.filter((c) => !c.made && c !== d && !!c.num && c.type === "number");
    if (!d || cs.length < 3 || cs.length > 10 || new Set(cs.map((c) => c.unit ?? "")).size > 1) return [];
    const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0 && at(t, d, i) !== null),
      X = rows.map((i) => months(d.num![i]!));
    if (new Set(X).size !== X.length) return [];
    const breaks = [
      ...new Set(
        [...T.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{4})\b/gi)].map((q) => Number(q[2]) * 12 + monthOf(q[1]!)),
      ),
    ]
      .filter((b) => X.filter((x) => x < b).length > 2 && X.filter((x) => x >= b).length > 2)
      .slice(0, 6);
    const by = (l: Col[]) =>
        rows.map((i) => {
          const v = l.map((c) => at(t, c, i)).filter((x): x is number => x !== null);
          return v.length ? mean(v) : null;
        }),
      halves = (l: Col[], b: number) =>
        [true, false].map((e) =>
          mean(
            l.flatMap((c) =>
              rows.flatMap((i, k) => {
                const v = at(t, c, i);
                return v !== null && X[k]! < b === e ? [v] : [];
              }),
            ),
          ),
        ) as [number, number],
      hits: { a: Col[]; b: Col[]; at: number; A: [number, number]; B: [number, number] }[] = [];
    for (const b of breaks)
      for (let k = 1; k < 2 ** (cs.length - 1); k++) {
        const a = cs.filter((_, i) => (k >> i) & 1),
          z = cs.filter((c) => !a.includes(c)),
          A = halves(a, b),
          B = halves(z, b);
        if ([...A, ...B].every((v) => printed(m, v))) hits.push({ a, b: z, at: b, A, B });
      }
    if (hits.length !== 1) return [];
    const h = hits[0]!,
      call = (l: Col[], [p, q]: [number, number]) => cap(named(T, p, q) ?? l.map((c) => wordsIn(c.name)).join(l.length === 2 ? " and " : ", ")),
      na = call(h.a, h.A),
      nb = call(h.b, h.B);
    if (na === nb) return [];
    const dp = Math.min(3, Math.max(...cs.map((c) => c.dp)) + 1),
      list = (l: Col[]) =>
        l
          .map((c) => wordsIn(c.name))
          .join(", ")
          .replace(/, ([^,]*)$/, " and $1");
    // A month one of them has no number for stands on the rest, and counts for that many when the averages are taken.
    const many = (l: Col[]) => rows.map((i) => l.filter((c) => at(t, c, i) !== null).length),
      thin = [h.a, h.b].some((l) => many(l).some((n) => n < l.length));
    return [
      {
        from: t,
        head: [...(thin ? ["Readings"] : []), "Set", "Month", `Average${cs[0]!.unit ? ` (${cs[0]!.unit})` : ""}`],
        rows: [
          [na, h.a],
          [nb, h.b],
        ].flatMap(([n, l]) =>
          by(l as Col[]).flatMap((v, k) => (v === null ? [] : [[...(thin ? [many(l as Col[])[k]!] : []), n as string, X[k]!, round(v, dp)]])),
        ),
        rowName: "month",
        instead: ["agree"],
        notes: [
          `${na} ${h.a.length > 1 ? "are" : "is"} ${list(h.a)}, and ${nb.charAt(0).toLowerCase()}${nb.slice(1)} ${h.b.length > 1 ? "are" : "is"} ${list(h.b)}: the averages in the write-up come out no other way.`,
          ...(thin ? ["Where a place has no number for a month, that month is the average of the rest."] : []),
        ],
        offers: [
          {
            form: "curve",
            parts: { x: "Month", y: `Average${cs[0]!.unit ? ` (${cs[0]!.unit})` : ""}`, name: "Set", ...(thin ? { n: "Readings" } : {}) },
            set: { kind: "line", say: true, months: true, spot: h.at, dots: "one month's average" },
            says: `${squash(na).toLowerCase()} against ${squash(nb).toLowerCase()}, month by month, before and after the change`,
          },
        ],
      },
    ];
  });
};
