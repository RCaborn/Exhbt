import { plainName, squash } from "./num";
import type { Table } from "./table";

/**
 * A codebook kept as a table of its own, a row for each code: "Q3 | Where do you live? | 1 | University halls". What it says is written over the codes of the columns
 * it names, so that a 1 is "University halls" wherever a graph speaks, a column's question is what the column is called, and a code for "no answer" is a gap. A code that
 * only names something has no size left to be drawn, averaged or ranked by. A key of the form "1 = halls; 2 = rented" is book.ts's.
 */
const key = (s: string): string =>
    plainName(s)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ""),
  CODE = /^(?:-?\d{1,4}(?:\.0)?|[A-Za-z]{1,3})$/,
  NONE =
    /^(?:no (?:answer|response|reply|data)|not (?:answered|stated|known|applicable|given|recorded)|missing|refused|unknown|n\/?a|blank|prefer(?:red)? not to (?:say|answer)|skipped|did not answer|didn['\u2019]t (?:answer|say)|don['\u2019]t know)\b(?!\s+(?:from|by|within|after|until)\b)/i,
  same = (s: string) => squash(s).toLowerCase().replace(/\.0$/, "");
/** Words that have a size in them are steps, and keep the numbers they were typed as. */
const STEP =
  /\b(?:agree|disagree|never|rarely|seldom|sometimes|some of|often|always|usually|satisfied|dissatisfied|likely|unlikely|important|confident|poor|fair|good|excellent|low|medium|high|none|mild|moderate|severe|easy|difficult|hard|less|more|most|least|under|over|daily|weekly|monthly|first|second|third|year \d|\d)\b/i;
type Entry = { asks: string; to: Map<string, string> };
/** What each column of the codebook's own list is, by the column's name in the file. */
function bookIn(t: Table, others: readonly Table[]): Map<string, Entry> | null {
  if (t.n < 3 || t.n > 400 || t.cols.length < 3 || t.cols.length > 7) return null;
  const heads = new Set(others.flatMap((o) => (o === t ? [] : o.cols.map((c) => key(c.name))))),
    name = t.cols.find((c) => {
      const v = [...new Set(c.raw.map(key).filter(Boolean))];
      return v.length > 0 && v.length < t.n && v.filter((k) => heads.has(k)).length >= Math.max(1, v.length * 0.6);
    }),
    code = t.cols.find((c) => c !== name && c.raw.filter((r) => CODE.test(squash(r))).length > t.n * 0.8),
    says = [...t.cols]
      .reverse()
      .find((c) => c !== name && c !== code && c.raw.filter((r) => /[a-z]{2}|\d\s?[-\u2013]\s?\d/i.test(r)).length > t.n * 0.8);
  if (!name || !code || !says) return null;
  const asks = t.cols.find((c) => c !== name && c !== code && c !== says && c.raw.some((r) => / /.test(squash(r)))),
    out = new Map<string, Entry>();
  let on = "";
  for (let i = 0; i < t.n; i++) {
    // A name given once stands for the codes under it.
    on = key(name.raw[i] ?? "") || on;
    const c = same(code.raw[i] ?? ""),
      w = squash(says.raw[i] ?? "");
    if (!on || !c || !w || w.length > 80) continue;
    const e = out.get(on) ?? { asks: squash(asks?.raw[i] ?? ""), to: new Map<string, string>() };
    if (!e.to.has(c)) e.to.set(c, w);
    out.set(on, e);
  }
  return [...out.values()].some((e) => e.to.size > 1) ? out : null;
}
export function readCodebooks(tables: readonly Table[]): void {
  for (const b of tables) {
    const book = bookIn(b, tables);
    if (!book) continue;
    for (const t of tables) {
      if (t === b) continue;
      for (const c of t.cols) {
        const e = book.get(key(c.name));
        if (!e || e.to.size < 2 || c.made) continue;
        const said = c.raw.map((r) => (squash(r) ? e.to.get(same(r)) : "")),
          known = said.filter((w) => w !== undefined).length;
        // A code the book doesn't have is a code nobody can say, and a column of them stays as it is.
        if (known < t.n) continue;
        const order = [...new Set(e.to.values())].filter((w) => !NONE.test(w) && said.includes(w));
        if (order.length < 2 || order.length > 12) continue;
        c.type = "group";
        c.levels = order;
        c.lv = Int16Array.from(said, (w) => (w ? order.indexOf(w) : -1));
        c.gaps = c.lv.reduce((n, v) => n + (v < 0 ? 1 : 0), 0);
        delete c.unit;
        if (order.filter((w) => STEP.test(w)).length >= order.length - 1) {
          c.ordered = true;
          if (c.num) c.num = Float64Array.from(c.num, (v, i) => (c.lv![i]! < 0 ? NaN : v));
        } else {
          delete c.num;
          delete c.ordered;
        }
        if (e.asks && e.asks.length <= 90) c.say = e.asks.replace(/\?$/, "");
      }
    }
  }
}
