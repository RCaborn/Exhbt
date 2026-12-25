import type { Settled } from "./card";
import { colOf, tableOf, type View } from "./choose";
import type { F } from "./facts";
import { has, type Table } from "./table";
import { aside } from "./beside";
import { count } from "./claims";
import { esc, plainName, plainNumber } from "./num";
import { many } from "./reader";

/**
 * A graph of names prints every row's number, so a note that starts with one of them would print it twice.
 * "19 of 27 votes cast" beside a 19 becomes "Out of 27 votes cast", or goes when the 27 is said already.
 */
export function once(m: Settled, v: View, note: string): string | null {
  if (v.small !== "names" || v.y.length !== 1) return note;
  const lead = /^\{([FS]\d+)\}[\s,:;]*(.*)$/.exec(note);
  if (!lead) return note;
  const f: F | undefined = m.facts.find((q) => q.id === lead[1]),
    s = f ? undefined : m.sid(lead[1]!),
    val = (f ?? s)?.value,
    t = tableOf(m, v.table)!,
    y = colOf(t, v.y[0]);
  if (val === undefined || !y?.num) return note;
  const at = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(y, i));
  if (f?.parts || !at.some((i) => Math.abs(y.num![i]! - val) < 1e-9)) return note;
  const rest = lead[2]!.trim();
  if (!rest) return null;
  const of = /^(?:out )?of (?:the )?(\{([FS]\d+)\}|[\d,]+)\b(.*)$/i.exec(rest);
  // "26 of 37" is one stated number and its whole: the 26 is beside its mark, so the note says what it is out of.
  const all = f?.of ?? s?.of;
  if (!of && all && all !== val && !/%/.test((f ?? s)!.text) && !/^(?:[a-z-]+\s){0,3}?(?:out\s)?of\b/i.test(rest))
    return t.holds?.n === all ? null : `Out of ${all}${rest ? ` ${rest}` : ""}`;
  if (of) {
    const n = of[2] ? (m.facts.find((q) => q.id === of[2]) ?? m.sid(of[2]))?.value : Number(of[1]!.replace(/,/g, "")),
      sum = at.reduce((a, i) => a + y.num![i]!, 0);
    return (n !== undefined && t.holds?.n === n) || (n === sum && !!t.holds) ? null : `Out of ${of[1]}${of[3]}`;
  }
  return rest.split(" ").length < 3 ? null : rest.charAt(0).toUpperCase() + rest.slice(1);
}
/** "Ten pupils" over eight marks, with nothing to say where the other two went. */
export function overcounts(m: Settled, v: View, tested: string): string | null {
  const t: Table | undefined = tableOf(m, v.table);
  if (!t || t.holds || t.summary || t.turned || t.rowName === "row" || !["marks", "nothing", "cloud", "tail"].includes(v.form)) return null;
  const row = t.rowName.toLowerCase(),
    said = new RegExp(`\\b(\\d[\\d,]*|[a-z]+(?:-[a-z]+)?) (?:[a-z]+ )?(?:${esc(row)}|${esc(many(row))})\\b`, "i").exec(tested),
    n = said ? count(said[1]) : undefined;
  if (n === undefined) return null;
  const use = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i]),
    full = use.filter((i) =>
      [...v.y, v.x].every((c) => {
        const q = colOf(t, c);
        return !q || has(q, i);
      }),
    ).length;
  return n > full && n !== t.n && n !== t.n - t.left.length ? `${said![0]}, and the picture has ${full}` : null;
}
/**
 * A title that says 70% over a graph of counts can't be seen in it. The note then turns the count into the
 * share: "70% of 37 cases". Nothing comes back when the title's number is drawn, or isn't a share of what is.
 */
export function shareNote(m: Settled, v: View, title: string, mark?: F): string | null {
  if (v.small !== "names" || v.y.length !== 1 || !mark) return null;
  const t = tableOf(m, v.table)!,
    y = colOf(t, v.y[0]);
  if (!y?.num || y.unit) return null;
  const at = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(y, i)),
    sum = at.reduce((a, i) => a + y.num![i]!, 0);
  if (at.some((i) => y.num![i]! < 0 || y.num![i]! % 1) || !sum) return null;
  for (const id of [...title.matchAll(/\{([FS]\d+)\}/g)].map((q) => q[1]!)) {
    const q = m.facts.find((f) => f.id === id) ?? m.sid(id);
    if (!q || !/%/.test(`${q.text}${q.unit ?? ""}`)) continue;
    if (Math.abs((100 * mark.value) / sum - q.value) <= 0.51) return `{${id}} of ${sum} ${t.holds ? many(t.holds.what) : many(t.rowName)}`;
  }
  return null;
}
/** The same, when the title calls the other column by its everyday name: the write-up gives that name with the column's own first and last numbers. */
function elsewhere(m: Settled, v: View, title: string): string | null {
  const parts = title.split(/,?\s(?:while|whereas|but|though|although)\s/i);
  if (v.form !== "time" || v.by || parts.length !== 2) return null;
  const t = tableOf(m, v.table)!,
    run = colOf(t, v.x);
  if (!run?.num) return null;
  for (const p of parts) {
    const who =
      /^((?:the|its|our|their) [a-z-]+(?: [a-z-]+)??|[a-z-]+) (?:(?:only|nearly|almost|barely|roughly|about|more than|over|just) )*(?:[a-z]+(?:ed|led)|grew|rose|fell|shrank|went|sank|stood|stayed|held|kept)\b/i.exec(
        p.trim(),
      )?.[1];
    if (!who || /[\d{]/.test(p)) continue;
    for (const c of t.cols) {
      if (!c.num || c === run || c.type !== "number" || c.made || v.y.includes(c.name)) continue;
      const is = Array.from({ length: t.n }, (_, i) => i)
        .filter((i) => t.keep[i] && has(c, i) && has(run, i))
        .sort((a, b) => run.num![a]! - run.num![b]!);
      if (is.length < 2) continue;
      const from = c.raw[is[0]!]!.trim(),
        to = c.raw[is.at(-1)!]!.trim(),
        noun = who.toLowerCase().split(" ").at(-1)!,
        name = plainName(c.name).toLowerCase();
      if (from === to) continue;
      if (
        m.sentences.some(
          (s) =>
            s.low.includes(noun) &&
            new RegExp(`(?<![\\d.,])${from.replace(/\W/g, "\\$&")}(?![\\d.]\\d|\\d).*(?<![\\d.,])${to.replace(/\W/g, "\\$&")}(?![\\d.]\\d|\\d)`).test(
              s.text,
            ),
        )
      )
        return `${who.charAt(0).toUpperCase()}${who.slice(1)} went from ${plainNumber(c.num[is[0]!]!, c.dp)} to ${plainNumber(c.num[is.at(-1)!]!, c.dp)}${c.unit ? "" : ` ${name}`}`;
    }
  }
  return null;
}
/** "While the town nearly tripled", over the clubs alone: the other column isn't drawn, so its two ends are said beside the line. */
export function otherSide(m: Settled, v: View, title: string): string | null {
  const q = aside(m, title, { v });
  if (!q || !("other" in q)) return elsewhere(m, v, title);
  const { col, from, to } = q.other,
    u =
      col.unit && !from.includes(col.unit) && !/^[£$€]/.test(from)
        ? /^[£$€]$/.test(col.unit)
          ? [col.unit, ""]
          : ["", /^%$/.test(col.unit) ? "%" : ` ${col.unit}`]
        : ["", ""],
    name = plainName(col.name);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} went from ${u[0]}${from}${u[1]} to ${u[0]}${to}${u[1]}`;
}
/**
 * A title about a number worked out from the line's slope: "a gradient of 4.03 gives g = 9.79". The slope is what
 * is drawn, so the note says what it gives, and the title's number can be found in the picture.
 */
export function given(m: Settled, v: View, title: string, mark?: F): string | null {
  if (v.form !== "cloud" || mark?.kind !== "slope") return null;
  const mine = /\d[\d,]*(?:\.\d+)?/.exec(mark.text)?.[0];
  if (!mine || mine.replace(/\D/g, "").length < 2) return null;
  for (const id of [...title.matchAll(/\{(S\d+)\}/g)].map((q) => q[1]!)) {
    const s = m.sid(id);
    if (!s || s.value === mark.value) continue;
    const num = s.text.replace(/[^\d.,]/g, "");
    if (
      s.where.some((w) => {
        const a = w.text.indexOf(mine),
          b = w.text.indexOf(num, a + mine.length);
        return a >= 0 && b > a && /\b(?:gives?|gave|giving|makes?|means?|puts?|so|works? out|comes? (?:out|to)|equals?)\b/i.test(w.text.slice(a, b));
      })
    )
      return `{${mark.id}}, which gives {${id}}`;
  }
  return null;
}
