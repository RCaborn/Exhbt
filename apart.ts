import type { Material } from "./read-all";
import { colOf, tableOf, type View } from "./choose";
import type { F } from "./facts";

/** The row that sits far off a cloud's line, when this fact is that row's number, and the line drawn without it. */
export function farRow(m: Material, v: View, f?: F): { row: F; line?: F } | null {
  if (v.form !== "cloud" || v.small || !v.x) return null;
  const same = (q: F) => q.table === v.table && q.cols[0] === v.y[0] && q.cols[1] === v.x,
    row = m.facts.find(
      (q) =>
        q.kind === "min" &&
        same(q) &&
        / the row far from the line$/.test(q.words) &&
        (!f || q === f || (["min", "max", "value"].includes(f.kind) && f.cols[0] === q.cols[0] && Math.abs(f.value - q.value) < 1e-9)),
    );
  if (!row) return null;
  return {
    row,
    line: m.facts.find(
      (q) =>
        q.kind === "slope" &&
        same(q) &&
        q.conds.length === 1 &&
        q.conds[0]!.op === "!=" &&
        q.conds[0]!.col === row.conds[0]!.col &&
        q.conds[0]!.value === row.conds[0]!.value,
    ),
  };
}
const LEFT =
  /\b(?:line|fit(?:ted)?|trend|slope|gradient)\b[^.]*\b(?:without|leaves? out|left out|leaving out|except|excluding|ignoring|not counting)\b|\b(?:without|leaving out|excluding|ignoring|not counting)\b[^.]*\b(?:line|trend|slope|gradient)\b/i;
/** The write-up says its line is drawn without the row that stands apart. */
export function lineWithout(m: Material, v: View): F | undefined {
  const q = farRow(m, v);
  if (!q?.line) return undefined;
  const name = nameOf(m, v, q.row);
  if (!name.length) return undefined;
  return m.sentences.some((s) => LEFT.test(s.text) && name.some((w) => s.low.includes(w))) ? q.line : undefined;
}
function nameOf(m: Material, v: View, f: F): string[] {
  const t = tableOf(m, v.table)!,
    c = colOf(t, f.conds[0]?.col),
    l = t.cols.find((q) => q.type === "label"),
    i = c?.num ? c.num.findIndex((x) => String(x) === f.conds[0]!.value) : -1;
  return i >= 0 && l ? (l.raw[i]!.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? []) : [];
}
/**
 * "Without the torn kite" beside the torn kite's own mark says the opposite of what is there. Over a line that
 * leaves the kite out it becomes "The torn kite, left out of the line", and anywhere else it goes. Null drops the note.
 */
export function aside(m: Material, v: View, note: string, f?: F): string | null {
  if (/^(?:than|whereas|although|which|whose|because|unless|nor|but)\b/i.test(note)) return null;
  const q = /^(?:without|excluding|except(?: for)?|leaving out|not counting|apart from|minus|ignoring)\s+(.+)$/i.exec(note);
  if (!q || !f || f.kind === "count" || f.parts) return note;
  // The line without that row is marked, and the note hangs beside the row itself.
  if (v.form === "cloud" && f.kind === "slope" && f.conds.length === 1 && f.conds[0]!.op === "!=")
    return `${q[1]!.charAt(0).toUpperCase()}${q[1]!.slice(1).replace(/[.,;]$/, "")}, left out of the line`;
  const far = farRow(m, v, f),
    name = f.conds.length === 1 ? nameOf(m, v, f) : [],
    own = name.some((w) => q[1]!.toLowerCase().includes(w));
  if (!own && !far) return note;
  return far?.line ? `${q[1]!.charAt(0).toUpperCase()}${q[1]!.slice(1).replace(/[.,;]$/, "")}, left out of the line` : null;
}
const TWO =
    /\b(?:more|higher|faster|longer|bigger|greater|stronger|taller|further|heavier|warmer|hotter|louder|deeper|later|older|less|lower|slower|fewer|shorter|smaller|weaker|lighter|cooler|colder|quieter|sooner|younger)\b/gi,
  LOW = /^(?:less|lower|slower|fewer|shorter|smaller|weaker|lighter|cooler|colder|quieter|sooner|younger)$/i;
/** "Every kite but the torn one flew higher in more wind", held against every other row in order. */
export function allBut(m: Material, v: View, s: string): true | string | null {
  const far = farRow(m, v),
    q = /\b(?:every|all|each)\b[^,]*?\b(?:but|except(?: for)?|apart from|bar)\s+(?:the |a )?(.+)$/i.exec(s);
  if (!far) return null;
  const words = s.match(TWO) ?? [],
    way = words.filter((w) => LOW.test(w)).length % 2 ? -1 : 1;
  // "Kites flew higher in more wind" is about the line, whichever row was marked.
  if (!q)
    return words.length === 2 &&
      far.line &&
      !/\b(?:every\w*|all|each|always|none?|never|only|than)\b|\d|\{/i.test(s) &&
      Math.sign(far.line.value) === way &&
      !far.line.unclear
      ? true
      : null;
  const who = nameOf(m, v, far.row).filter((w) => q[1]!.toLowerCase().includes(w));
  if (!who.length) return null;
  const t = tableOf(m, v.table)!,
    x = colOf(t, v.x)!,
    y = colOf(t, v.y[0])!,
    c = far.row.conds[0]!,
    on = colOf(t, c.col)!,
    rows = Array.from({ length: t.n }, (_, i) => i)
      .filter((i) => t.keep[i] && Number.isFinite(x.num![i]!) && Number.isFinite(y.num![i]!) && String(on.num![i]) !== c.value)
      .sort((a, b) => x.num![a]! - x.num![b]!);
  if (words.length !== 2) return null;
  const ok = rows.every((i, k) => !k || (Math.sign(y.num![i]! - y.num![rows[k - 1]!]!) || way) === way);
  return ok ? true : '"every", and another row breaks the run as well';
}
