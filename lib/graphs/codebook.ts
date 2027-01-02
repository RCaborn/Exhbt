import { plainName, squash } from "./num";
import { personLike } from "./person";
import type { Grid } from "./read";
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
/**
 * A list of what each column of another table is, a row for each: "C1 | Patient identifiers on chart". Every code stands in it once, and what it says becomes the column's
 * name in words. The list may hold more than that, such as a standard for each.
 */
function columnsNamed(b: Table, tables: readonly Table[]): void {
  if (b.n < 2 || b.n > 60 || b.cols.length < 2 || b.cols.length > 6) return;
  for (const t of tables) {
    if (t === b) continue;
    const of = (r: string) => t.cols.find((c) => key(c.name) === key(r)),
      name = b.cols.find((c) => {
        const v = c.raw.map(key);
        return v.every(Boolean) && new Set(v).size === b.n && c.raw.filter(of).length >= Math.max(2, b.n * 0.6);
      }),
      says = b.cols.find(
        (c) =>
          c !== name &&
          new Set(c.raw.map((r) => squash(r).toLowerCase())).size === b.n &&
          c.raw.every((r) => /\p{L}{3}/u.test(r) && squash(r).length <= 90),
      );
    if (name && says)
      name.raw.forEach((r, i) => {
        const c = of(r);
        if (c && !c.made && !c.say) c.say = squash(says.raw[i]!).replace(/[?.]$/, "");
      });
  }
}
/** Names that fit beside a line, all cut alike: "A - insignia cloth" of "A - insignia cloth, acrylic glue". */
const namesIn = (l: readonly string[]): string[] => l.map((s) => (l.some((q) => q.length > 34) ? squash(s.split(/\s*[,;(]/)[0]!) : s));
/** Where something stands in time is no code: a key of weeks gives their dates, and the run along them would be lost. */
const WHEN =
    /^(?:days?|weeks?|wks?|months?|years?|yrs?|terms?|hours?|hrs?|min(?:ute)?s?|dates?|times?|visits?|rounds?|sessions?|periods?|quarters?|seasons?)\b/i,
  /** Codes as somebody gives them out: 1, 2, 3 or 0, 1, and after those perhaps a 9 for "not said". "12, 22" beside two clubs are results. */
  givenOut = (codes: readonly string[]): boolean => {
    const n = codes.map(Number).sort((a, b) => a - b);
    return codes.every((s) => /^\d{1,2}$/.test(s)) && n[0]! <= 1 && n.every((v, i) => !i || v === n[i - 1]! + 1 || (i > 1 && i === n.length - 1));
  };
/**
 * A key with the column's own name over its codes, on a sheet of its own or in a small table: "type | tape", and under it "1 | A - insignia cloth". Its codes were given
 * out, each stands in it once, left of a name that no other has, and in the data they come again and again. Nobody's own name is taken from one, and
 * where the write-up itself speaks of "site 3", the site keeps its number. Codes of letters are codes.ts's.
 */
function keyIn(g: Grid, tables: readonly Table[], text: string): Map<string, Entry> | null {
  const [head, ...body] = g.cells.map((r) => r.map(squash)).filter((r) => r.filter(Boolean).length > 1);
  if (!head || body.length < 2 || body.length > 40) return null;
  const own = tables.filter((t) => place(t.from) !== place(g.from)),
    out = new Map<string, Entry>(),
    each = (c: number): string[] => body.map((r) => r[c] ?? ""),
    apart = (l: readonly string[]): boolean => l.every(Boolean) && new Set(l.map((s) => s.toLowerCase())).size === l.length,
    /** The column in the data that these are the codes of: more rows than codes, and a code that comes again. */
    coded = (of: string): boolean =>
      own.some((t) =>
        t.cols.some((q) => {
          const v = key(q.name) === of ? q.raw.map((r) => same(r)).filter(Boolean) : [];
          return v.length > body.length && new Set(v).size < v.length;
        }),
      );
  head.forEach((h, c) => {
    const of = key(h),
      codes = each(c).map(same),
      word = plainName(h).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!of || WHEN.test(plainName(h)) || personLike(plainName(h)) || !apart(codes) || !givenOut(codes) || !coded(of)) return;
    if (new RegExp(`\\b${word}s?\\s+(?:no\\.?\\s*)?(?:${codes.join("|")})\\b`, "i").test(text)) return;
    const says = head.flatMap((q, d) => {
      const l = namesIn(each(d)),
        // "site | name" names a place, and "code | name" may name anybody.
        whose = /^names?$/i.test(plainName(q)) ? /^(?:code|no|number|num|key)$/i.test(plainName(h)) : personLike(plainName(q));
      return d > c && !whose && l.every((s) => /\p{L}{3}/u.test(s) && s.length <= 60) && apart(l) ? [l] : [];
    })[0];
    if (says) out.set(of, { asks: "", to: new Map(codes.map((s, i) => [s, says[i]!])) });
  });
  return out.size ? out : null;
}
const place = (f: { file: string; part?: string }): string => `${f.file}|${f.part ?? ""}`;
/** Marks out of something, which may be averaged, and other steps, which have an order and no size. */
const MARKS = /^(?:scores?|ratings?|severity|scale)\b/i,
  STEPS = /^(?:levels?|grades?|stages?|bands?|degrees?|doses?|steps?|ranks?)\b/i,
  /** "5 mg/L", "10 mg/L", "20 mg/L": each name has a number, and each is larger than the one before. */
  climbs = (names: readonly string[]): boolean => {
    const n = names.map((s) => Number(/\d+(?:\.\d+)?/.exec(s.replace(/(?<=\d),(?=\d{3})/g, ""))?.[0] ?? NaN));
    return n.length > 2 && n.every((v, i) => !Number.isNaN(v) && (!i || v > n[i - 1]!));
  };
export function readCodebooks(tables: readonly Table[], grids: readonly Grid[], text = ""): void {
  for (const b of tables) columnsNamed(b, tables);
  const books = [
    ...tables.map((b) => ({ book: bookIn(b, tables), from: place(b.from) })),
    ...grids.map((g) => ({ book: keyIn(g, tables, text), from: place(g.from) })),
  ];
  for (const { book, from } of books) {
    if (!book) continue;
    for (const t of tables) {
      if (place(t.from) === from) continue;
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
        if (order.filter((w) => STEP.test(w)).length >= order.length - 1 || MARKS.test(plainName(c.name))) {
          c.ordered = true;
          if (c.num) c.num = Float64Array.from(c.num, (v, i) => (c.lv![i]! < 0 ? NaN : v));
        } else {
          delete c.num;
          if (climbs(order) || STEPS.test(plainName(c.name))) c.ordered = true;
          else delete c.ordered;
        }
        if (e.asks && e.asks.length <= 90) c.say = e.asks.replace(/\?$/, "");
      }
    }
  }
}
