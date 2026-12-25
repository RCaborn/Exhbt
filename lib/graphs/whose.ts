import type { Settled } from "./card";
import { alike, roots, told } from "./sides";
import { squash } from "./num";
import type { Said, Sentence } from "./text";
import { colOf, rowsIn, visible, type View } from "./choose";
import { has } from "./table";

/**
 * A name has to belong to the number it stands beside. Each stated number has its own sentence, and a
 * name whose words come from another number's sentence describes that other case. When the write-up
 * gives a number for the case the name describes, that number is drawn; else the name goes.
 */
const WORKED =
    /\b(?:would (?:be|give|make|come|take|have)|should (?:be|give)|comes? to|came to|works? out|worked out|gives?|so|predict\w*|expect\w*|estimat\w*|calculat\w*|formula|in theory|promis\w*|claims?|claimed|makes)\b/i,
  SEEN = /\b(?:measured|observed|recorded|actual|weighed|timed|counted)\b/i;
const at = (s: Said, w: Sentence) => {
  const q = new RegExp(`(?<![\\d.,])${s.text.replace(/^\u2212/, "").replace(/[.*+?^${}()|\\]/g, "\\$&")}(?!\\d|[.,]\\d)`).exec(w.text);
  return q ? q.index : -1;
};
const same = (a: Said, b: Said) => (a.unit ?? "") === (b.unit ?? "") && !a.of === !b.of;
/** Worked out by a sum or promised by someone, and never seen: "it would be 2.7", "so 3 an hour". */
export const workedOut = (s: Said) => {
  const l = told(s);
  return (
    l.length > 0 &&
    !s.cell &&
    l.every((w) => {
      const i = at(s, w),
        part = w.text
          .slice(0, i < 0 ? undefined : i)
          .split(/[;:]\s/)
          .pop()!;
      return WORKED.test(part.slice(-34)) && !SEEN.test(w.text);
    })
  );
};
/** "No breakdowns" beside "with breakdowns it comes to 2.1" is the number given just before the breakdowns came in. */
export function withoutIt(m: Settled, s: Said, name: string, set: Said[]): Said | null {
  const q = /^(?:no|without(?: the| any)?|before(?: the)?)\s+(\S.*)$/i.exec(squash(name));
  if (!q || s.cell) return null;
  const r = roots(q[1]!);
  if (!r.length) return null;
  for (const o of set) {
    if (o === s || !same(o, s)) continue;
    const w = told(o).find(
      (k) =>
        new RegExp("\\b(?:with|after|once|including|counting)\\b", "i").test(k.text) &&
        r.every((x) => alike(roots(k.text.slice(0, Math.max(0, at(o, k)))), x)),
    );
    if (!w) continue;
    // Read back from there to the number before it: "it would be 2.7. With breakdowns it comes to 2.1".
    const i = m.sentences.indexOf(w),
      back = [w, ...m.sentences.slice(Math.max(0, i - 2), i).reverse()];
    for (const k of back) {
      const l = m.said
        .filter((z) => z !== o && z.role === "value" && same(z, o) && z.where.includes(k) && at(z, k) >= 0 && (k !== w || at(z, k) < at(o, k)))
        .sort((a, b) => at(b, k) - at(a, k));
      if (l.length) return l[0] === s ? null : set.includes(l[0]!) ? null : l[0]!;
    }
  }
  return null;
}
/** Whether the name's words are another number's and not this one's, or it says "measured" of a sum. */
export function notItsName(m: Settled, s: Said, name: string): boolean {
  if (s.cell) return false;
  const own = told(s);
  if (!own.length) return false;
  if (SEEN.test(name) && workedOut(s)) return true;
  const r = roots(name.replace(/\b(?:no|before|after|with|without|new|old|first|last)\b/gi, " "));
  if (!r.length) return false;
  const mine = own
    .flatMap((w) => [
      w.text,
      w.under,
      m.sentences[m.sentences.indexOf(w) - 1] && /^(?:it|its|that|this|they|with|without|after|before)\b/i.test(w.text)
        ? m.sentences[m.sentences.indexOf(w) - 1]!.text
        : "",
    ])
    .flatMap(roots);
  if (r.some((x) => alike(mine, x))) return false;
  return m.said.some(
    (o) => o !== s && o.role === "value" && same(o, s) && told(o).some((w) => !own.includes(w) && r.some((x) => alike(roots(w.text), x))),
  );
}
/** Who gives the number, when the sentence opens by saying so: "The leaflet promises", "Our supplier claims". */
export function giver(s: Said): string | null {
  for (const w of told(s)) {
    const q =
      /^(?:the|a|an|our|my|its)\s+((?:[a-z]+ )?[a-z]{3,})\s+(?:promises|promised|claims|claimed|says|said|states|stated|advertises|advertised|predicts|predicted|expects|expected|suggests|suggested|recommends|gives|gave)\b/i.exec(
        w.text,
      );
    if (q) return q[1]!.charAt(0).toUpperCase() + q[1]!.slice(1);
  }
  return null;
}
/** A test line that compares with a case the picture doesn't show: its words are the sentence of a number left out. */
export function testsAnother(m: Settled, tested: string, set: Said[]): boolean {
  const q = /\b(?:compared (?:with|to)|against|versus)\s+(.+)$/i.exec(tested);
  if (!q || set.some((s) => s.cell)) return false;
  const r = roots(q[1]!),
    of = (s: Said) =>
      r.filter((x) =>
        alike(
          told(s).flatMap((w) => roots(w.text)),
          x,
        ),
      ).length,
    here = Math.max(0, ...set.map(of));
  const others = m.said.filter(
    (s) => !set.includes(s) && s.role === "value" && set.some((d) => same(d, s)) && told(s).some((w) => !set.some((d) => d.where.includes(w))),
  );
  return others.some((s) => {
    const own = told(s).flatMap((w) => roots(w.text));
    return (
      r.some(
        (x) =>
          alike(own, x) &&
          !set.some((d) =>
            alike(
              told(d).flatMap((w) => roots(w.text)),
              x,
            ),
          ),
      ) || of(s) > here
    );
  });
}

/**
 * A stated number no drawn mark has: "18 cm by August" beside the depths in March. Written large among
 * those marks it reads as one of them, so it is left out of the drawing.
 */
export function undrawn(m: Settled, v: View, s: Said, line?: Said, any = false): boolean {
  const t = m.tables.find((q) => q.id === v.table);
  if (!t || s === line || s.role !== "value" || (!any && s.cell)) return false;
  const cols = [...v.y, v.x].map((n) => colOf(t, n)).filter((c) => !!c?.num),
    same2 = (u?: string) => (u ?? "") === (s.unit ?? "");
  if (!any && (!cols.some((c) => same2(c!.unit)) || !s.unit)) return false;
  const near = (x: number) => Math.abs(Math.abs(x) - Math.abs(s.value)) <= 0.5 * 10 ** -s.dp + 1e-9,
    rows = rowsIn(t, v);
  if (cols.some((c) => (any || same2(c!.unit)) && rows.some((i) => has(c!, i) && near(c!.num![i]!)))) return false;
  if (
    visible(m, { ...v, only: [] }).some((f) => f.meets.some((h) => h.s === s) || near(f.value)) ||
    m.facts.some(
      (f) =>
        f.table === t.id &&
        f.meets.some((h) => h.s === s) &&
        !(t.cols.some((c) => c.made && c.name === v.y[0]) && f.kind === "value" && !f.cols.some((c) => c === v.y[0] || c === v.x)),
    )
  )
    return false;
  // The gap between two of the marks drawn is something the picture shows.
  if (rows.length <= 40)
    for (const c of cols)
      if (same2(c!.unit))
        for (const i of rows) for (const j of rows) if (i < j && has(c!, i) && has(c!, j) && near(c!.num![i]! - c!.num![j]!)) return false;
  return true;
}
