import { written } from "../written";
import { counted, dayOf, monthAt, said, single } from "./cross";
import { colOf, has, kept, low, namer, plural, sayCol, squash } from "./kit";
import type { Material, Table } from "./types";
import type { Col } from "../table";

/**
 * Finding what a table counts: a line for each case, a cell that holds several themes, a column to tick for each answer, a line for each mention, or the
 * counts themselves. `people` is there where one case can be in several categories: the counts are then out of the people, and add up to more.
 */
export type How = "one" | "list" | "ticks" | "long" | "count";
export type Counted = {
  how: How;
  /** The column of categories, or of names beside a count. */ name: string;
  n?: string;
  cols?: string[];
  sep?: string;
  id?: string;
  /** A line for each case or mention of a case: the category, and the row of the table it came from. For "count", a line for each category with its number. */
  rows: { name: string; i: number; n?: number }[];
  /** Each category once, with its count, the most first, those that stand apart last. */
  tally: { name: string; n: number }[];
  people?: number;
  /** Cases that said nothing at all, by the write-up's own total. */ silent: number;
  notes: string[];
};

/** Not one of the things counted: what is left when the rest are named, and people who gave no answer. */
export const APART =
  /^(?:(?:all |any |the )?others?(?:\s*[(,:/].*| (?:reasons?|things?|themes?|issues?|causes?|categor\w+|kinds?|types?|problems?|topics?|species|items?|answers?|sources?))?|the rest|(?:something|anything) else|misc(?:ellaneous)?|general|none(?: of (?:these|the above|them))?|no (?:clear )?(?:theme|code|comment|answer|response|reply|category|reason|topic|issue|barrier|problem|concern|complaint|change|preference)s?(?: given| at all| found| raised)?|n\/?a|not (?:applicable|stated|given|known|sure|coded|codable|recorded|specified)|nothing|unknown|unclear|uncoded|uncategori[sz]ed|unclassified|unidentified|blank|missing|don'?t know|dk|prefer not to say|refused|unsure)\.?$/i;
export const SILENT = /^(?:no |n\/?a|not |none|nothing|uncod|blank|missing|unknown|unclear|don|dk|prefer|refused|unsure)/i,
  TOTAL = /^(?:grand |sub ?)?(?:total|sum|all)s?\b/i;
const COUNT =
  /^(?:counts?|n|no\.?|number|freq(?:uency)?|totals?|times?|mentions?|abundance|individuals?|records?|sightings?|tickets?|calls?|votes?|cases?|complaints?|incidents?|reports?|uses?|hits?|seen|found|caught|comments?|answers?|responses?|people|respondents?|participants?|students?)$|\b(?:counts?|number of|no\.? of|freq\w*|how many|mentions|mentioned|times (?:said|used|seen)|abundance|individuals|sightings|cases|complaints|incidents|tickets|calls|votes|comments|raised by|said by|chosen by|ticked by)\b/i;
const SEVERAL =
  /\b(?:comments|people|respondents|participants|students|patients|answers|responses|interviews|papers|articles|studies|households|raised by|said by|chosen by|ticked by|mentioned by)\b/i;
const PERSON =
    /\b(?:id|respondents?|participants?|persons?|people|comments?|answers?|responses?|interviews?|students?|patients?|customers?|papers?|articles?|stud(?:y|ies)|households?|visitors?|members?)\b/i,
  YES = /^(?:y|yes|true|1|x|tick(?:ed)?|selected|checked|\u2713|\u2714|\u2611|\u2705|\u2022|\u25cf)\ufe0f?$/i,
  NO = /^(?:n|no|false|0|-|\u2013|not selected|unchecked|unticked)?$/i;
const wrote = (m: Material): string => m.wrote ?? m.text,
  fold = (s: string): string =>
    squash(s)
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\.$/, ""),
  esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Names typed two ways are one: the way most rows have it is the way it is drawn. */
function settle(rows: Counted["rows"]): Counted["rows"] {
  const by = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const k = fold(r.name),
      q = by.get(k) ?? by.set(k, new Map()).get(k)!;
    q.set(squash(r.name), (q.get(squash(r.name)) ?? 0) + 1);
  }
  const best = new Map([...by].map(([k, q]) => [k, [...q].sort((a, b) => b[1] - a[1])[0]![0]])),
    typed = [...best.values()];
  if (typed.filter((n) => /^[a-z]{3}/.test(n)).length > typed.length * 0.7)
    for (const [k, n] of best) best.set(k, /^[a-z]{2,}(?![A-Z])/.test(n) ? n.charAt(0).toUpperCase() + n.slice(1) : n);
  return rows.map((r) => ({ ...r, name: best.get(fold(r.name))! }));
}
export function tallied(rows: readonly { name: string; n?: number }[]): { name: string; n: number }[] {
  const t = new Map<string, number>();
  for (const r of rows) t.set(r.name, (t.get(r.name) ?? 0) + (r.n ?? 1));
  return [...t].map(([name, n]) => ({ name, n })).sort((a, b) => Number(APART.test(a.name)) - Number(APART.test(b.name)) || b.n - a.n);
}
const real = (t: Counted["tally"]) => t.filter((q) => !APART.test(q.name)),
  mid = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b);
    return s[s.length >> 1] ?? 0;
  };
/** A few of them stand out: in a table where each has about as many as the next, how many there are is how the work was planned. */
const uneven = (t: Counted["tally"]): boolean => {
  const v = real(t).map((q) => q.n);
  return v.length > 2 && v[0]! >= 5 && v[0]! >= 1.5 * mid(v);
};

const TELLS =
  /\b(?:most (?:common|frequent|often|of)|commonest|came up most|top \w+|make up|makes up|made up|account(?:s|ed)? for|rank\w*|more than (?:any|all)|the (?:biggest|largest) (?:category|group|share)|mentioned|abundant)\b/i;
/** Whether the write-up speaks of these counts: a sentence that names one of the first few beside its own count or its own share. */
function told(t: Counted["tally"], of: readonly (number | undefined)[], m: Material): boolean {
  const top = real(t).slice(0, 5),
    names = real(t)
      .slice(0, 40)
      .map((q) => q.name);
  return wrote(m)
    .split(/(?<=[.!?])\s+|\n+/)
    .some((s) => {
      const hit = said(names, s)
        .map((q) => q.k)
        .filter((k) => k < top.length);
      if (!hit.length) return false;
      const nums = written(s);
      return (
        hit.some((k) =>
          nums.some((w) =>
            w.unit === "%" ? of.some((n) => n && Math.abs((100 * top[k]!.n) / n - w.v) <= 0.55 * 10 ** -w.dp) : w.v === top[k]!.n && w.v > 1,
          ),
        ) ||
        (TELLS.test(s) && hit.includes(0))
      );
    });
}
/** "51 of the 112 comments": how many the write-up gives a count out of. */
function outOf(n: number, m: Material, least: number): { of: number; noun: string } | null {
  for (const q of wrote(m).matchAll(
    new RegExp(`(?<![\\d.,])${n}(?: [a-z]+){0,4} (?:of|out of) (?:the |our |all |my )*([\\d,]{2,7})(?: ([a-z]+))?`, "gi"),
  )) {
    const of = Number(q[1]!.replace(/,/g, ""));
    if (of >= least && of >= n) return { of, noun: q[2] ?? "" };
  }
  return null;
}
const ASIS = /\be-?mail|phone|address|postcode|surname|\bnames?$/i;
/** Other columns of the table that a pressed case can say: when it was, who it came from, what was written. */
export const extras = (t: Table, not: readonly (string | undefined)[]): Col[] =>
  t.cols
    .filter(
      (c) =>
        !c.made &&
        !not.includes(c.name) &&
        !ASIS.test(c.name) &&
        t.n - c.gaps >= t.n * 0.5 &&
        (c.type === "date" ||
          c.type === "number" ||
          c.type === "group" ||
          (c.type === "order" && !!c.num) ||
          (c.type === "other" && c.raw.some((r) => r.split(" ").length > 3))),
    )
    .slice(0, 4);

const names = (c: Col): boolean =>
  !(c.levels && (c.ordered || c.levels.every((l) => /^[\d.,\s:/-]+$/.test(l)))) &&
  !c.raw.slice(0, 40).every((r) => !r || dayOf(r) >= 0 || monthAt(r) >= 0 || /^\d/.test(r));
const wordy = (c: Col): boolean => !c.made && (c.type === "label" || c.type === "group" || c.type === "other") && names(c);
/** What parts a cell of several themes, where most of the parts come up again and again. */
function listed(t: Table, c: Col, rows: readonly number[]): { sep: string; of: string[][] } | null {
  for (const sep of [";", "|", "\n", ",", "/"]) {
    let of = rows.map((i) =>
      (c.raw[i] ?? "")
        .split(sep === "," ? /,(?!\d{3}(?!\d))/ : sep)
        .map(squash)
        .filter(Boolean),
    );
    if (of.filter((q) => q.length > 1).length < Math.max(3, rows.length * 0.08)) continue;
    if (sep === ",") of = joined(of);
    const n = new Map<string, number>();
    for (const q of of) for (const p of q) n.set(fold(p), (n.get(fold(p)) ?? 0) + 1);
    const all = [...n.values()].reduce((a, b) => a + b, 0);
    if (
      n.size >= 4 &&
      n.size <= 60 &&
      [...n.values()].reduce((a, b) => a + (b >= 3 ? b : 0), 0) >= all * 0.8 &&
      all >= n.size * 2.5 &&
      of.flat().every((p) => p.length <= 70)
    )
      return { sep, of: of.map((q) => q.filter((p, k) => q.findIndex((x) => fold(x) === fold(p)) === k)) };
  }
  return null;
}
/** "Rent, bills and food" was one answer to tick: parts that never stand without each other are put back together. */
function joined(of: string[][]): string[][] {
  const n = new Map<string, number>(),
    two = new Map<string, number>();
  for (const q of of)
    q.forEach((p, k) => {
      n.set(p, (n.get(p) ?? 0) + 1);
      if (k) {
        const key = `${q[k - 1]}\u0001${p}`;
        two.set(key, (two.get(key) ?? 0) + 1);
      }
    });
  const whole = new Set(
    [...two]
      .filter(([key, k]) => {
        const [a, b] = key.split("\u0001") as [string, string];
        return k >= 2 && /^[a-z]/.test(b) && n.get(a) === k && n.get(b) === k;
      })
      .map(([key]) => key),
  );
  return whole.size
    ? of.map((q) =>
        q.reduce<string[]>((a, p) => {
          const last = a.at(-1),
            end = last?.split(", ").at(-1);
          if (last !== undefined && whole.has(`${end}\u0001${p}`)) a[a.length - 1] = `${last}, ${p}`;
          else a.push(p);
          return a;
        }, []),
      )
    : of;
}
/** Columns of ticks: yes and no, 1 and 0, or the answer's own words where it was chosen and nothing where it wasn't. */
function ticks(t: Table, rows: readonly number[]): Col[] {
  const cs = t.cols.filter((c) => {
    if (c.made || c.type === "date") return false;
    const v = rows.map((i) => squash(c.raw[i] ?? "")),
      on = v.filter((x) => YES.test(x)).length,
      one = new Set(v.filter(Boolean));
    return (
      (on > 0 && on < v.length && v.every((x) => YES.test(x) || NO.test(x))) ||
      (one.size === 1 && v.some((x) => !x) && fold([...one][0]!) === fold(c.name))
    );
  });
  return cs.length >= 5 && cs.length <= 40 ? cs : [];
}
const people = (rows: Counted["rows"], key: (i: number) => string): Set<string> =>
  new Set(rows.filter((r) => !APART.test(r.name) || !SILENT.test(r.name)).map((r) => key(r.i)));
/** Out of how many: the write-up's own number where it gives one beside the first count, and else all who were asked, less those with nothing to count. */
function whole(c: Omit<Counted, "people" | "silent" | "notes" | "tally">, m: Material, key: (i: number) => string, all: number): Counted {
  const tally = tallied(c.rows),
    some = people(c.rows, key).size,
    w = outOf(tally[0]!.n, m, some),
    n = w && w.of <= Math.max(all, some) * 3 ? w.of : all;
  return { ...c, tally, people: n, silent: Math.max(0, n - some), notes: [] };
}

/** What a cell says: the word its key gives for a code, and else what was typed. */
const cellIn = (c: Col, i: number): string => {
  const k = c.lv && c.levels ? c.lv[i]! : -1;
  return k >= 0 ? c.levels![k]! : (c.raw[i] ?? "");
};

const twin = (t: Table, N: Col, c: Col, m: Material): boolean => {
  const own = new Set(N.raw.map(fold));
  return m.tables.some((q) => {
    const n = q === t || q.made ? undefined : q.cols.find((k) => k.name === N.name),
      v = n && q.cols.find((k) => k.name === c.name);
    return (
      !!v?.num &&
      n!.raw.filter((r) => own.has(fold(r))).length >= own.size * 0.7 &&
      kept(q).some((i) => {
        const at = N.raw.findIndex((r) => fold(r) === fold(n!.raw[i] ?? ""));
        return at >= 0 && c.num![at] !== v.num![i];
      })
    );
  });
};

export function count(t: Table, m: Material): Counted[] {
  const rows = kept(t),
    out: Counted[] = [],
    own = t.cols.find((c) => !c.made && c.type === "label" && new Set(c.raw).size === t.n);
  if (t.n >= 20) {
    const T = ticks(t, rows);
    if (T.length) {
      const c = whole(
        {
          how: "ticks",
          name: "",
          cols: T.map((c) => c.name),
          rows: settle(
            rows.flatMap((i) =>
              T.flatMap((c) => {
                const v = squash(c.raw[i] ?? "");
                return v && (YES.test(v) || fold(v) === fold(c.name)) ? [{ name: sayCol(t, c.name), i }] : [];
              }),
            ),
          ),
        },
        m,
        String,
        rows.length,
      );
      if (told(c.tally, [c.people, rows.length], m)) out.push(c);
    }
    // Two columns of the same names say who is linked to whom, and a list of links isn't a tally.
    const set1 = (c: Col) => new Set(rows.map((i) => fold(c.raw[i] ?? "")).filter(Boolean)),
      linked = (c: Col): boolean => {
        const a = set1(c);
        return t.cols.some((q) => {
          if (q === c || q.made || !wordy(q)) return false;
          const b = set1(q),
            both = [...a].filter((w) => b.has(w)).length;
          return both >= 3 && both >= Math.min(a.size, b.size) * 0.5;
        });
      };
    for (const c of t.cols.filter(wordy)) {
      if (c === own || linked(c)) continue;
      const L = listed(t, c, rows);
      if (L) {
        const q = whole(
            { how: "list", name: c.name, sep: L.sep, rows: settle(rows.flatMap((i, k) => L.of[k]!.map((name) => ({ name, i })))) },
            m,
            String,
            rows.filter((i) => (c.raw[i] ?? "").trim()).length,
          ),
          v = real(q.tally).map((r) => r.n);
        if (v[0]! >= 1.25 * (v.at(-1) ?? 0) && told(q.tally, [q.people, rows.length], m)) out.push(q);
        continue;
      }
      const got = settle(rows.flatMap((i) => (c.raw[i] && (has(c, i) || APART.test(squash(c.raw[i]!))) ? [{ name: cellIn(c, i), i }] : []))),
        tally = tallied(got),
        v = real(tally);
      if (v.length < 6 || v.length > 400 || got.length < v.length * 2.5 || v.some((q) => q.name.length > 70) || !uneven(tally)) continue;
      // A line for each time somebody raised something: the person comes back, and never with the same thing twice.
      const id = own
        ? undefined
        : t.cols.find(
            (q) =>
              q !== c &&
              !q.made &&
              q.type !== "date" &&
              PERSON.test(q.name.replace(/_/g, " ")) &&
              (() => {
                const ids = new Set(got.map((r) => q.raw[r.i])),
                  pairs = new Set(got.map((r) => `${q.raw[r.i]}|${fold(r.name)}`));
                return ids.size >= 15 && got.length / ids.size >= 1.05 && got.length / ids.size <= 8 && pairs.size >= got.length * 0.97;
              })(),
          );
      if (id) {
        const seen = new Set<string>(),
          each = got.filter((r) => {
            const k = `${id.raw[r.i]}|${fold(r.name)}`,
              had = seen.has(k);
            seen.add(k);
            return !had;
          }),
          q = whole({ how: "long", name: c.name, id: id.name, rows: each }, m, (i) => id.raw[i] ?? "", new Set(got.map((r) => id.raw[r.i])).size);
        if (told(q.tally, [q.people], m)) out.push(q);
        continue;
      }
      if (told(tally, [got.length, rows.length], m)) out.push({ how: "one", name: c.name, rows: got, tally, silent: 0, notes: [] });
    }
  }
  const N = namer(t);
  if (!N || rows.length < 8 || rows.length > 2500 || N.type === "date" || !names(N)) return out;
  const whole1 = (c: Col): boolean => !c.made && !!c.num && !c.unit && !c.dp && c.type !== "date" && c !== N,
    siblings = t.cols.filter((c) => whole1(c) && c.type === "number").length;
  for (const c of t.cols) {
    // Counts taken on several visits, or in several places, belong side by side: only their total is one count of each thing.
    if (siblings > 3 && !/\b(?:totals?|all|sum|overall)\b/i.test(c.name)) continue;
    if (c.made || c.errorOf || !c.num || c.type === "date" || c.unit || c.dp || c === N) continue;
    const got = rows.flatMap((i) => (has(c, i) && !TOTAL.test(N.raw[i]!) ? [{ name: squash(N.raw[i]!), i, n: c.num![i]! }] : []));
    if (got.length < 8 || got.some((r) => r.n < 0 || !Number.isInteger(r.n))) continue;
    // "No." from 1 to 37 numbers the rows. And the same list counted in another table is a before and an after.
    const v1 = new Set(got.map((r) => r.n));
    if ((v1.size === got.length && Math.max(...v1) - Math.min(...v1) === got.length - 1) || twin(t, N, c, m)) continue;
    const tally = tallied(got).filter((q) => q.n > 0),
      sum = tally.reduce((a, q) => a + q.n, 0),
      first = real(tally)[0]?.n ?? 0;
    if (sum < 20 || !uneven(tally) || real(tally).length < 8) continue;
    const head = squash(c.name.replace(/_/g, " ")),
      pct = t.cols.find((q) => q !== c && q.num && (q.unit === "%" || /%|\b(?:share|per ?cent\w*|proportion)\b/i.test(q.name)));
    // The table's own column of shares says what they are out of.
    const from = pct
        ? mid(
            got.flatMap((r) =>
              has(pct, r.i) && pct.num![r.i]! > 0 && r.n >= first / 3
                ? [(100 * r.n) / (pct.num![r.i]! <= 1 && !/%/.test(pct.unit ?? "") ? pct.num![r.i]! * 100 : pct.num![r.i]!)]
                : [],
            ),
          )
        : 0,
      w = outOf(first, m, first),
      of = w && w.of < sum * 0.98 ? w.of : from && from < sum * 0.95 && from >= first ? Math.round(from) : 0;
    if (!COUNT.test(head) && !(from && Math.abs(from / sum - 1) < 0.03)) continue;
    if (!told(tally, [sum, of || undefined, from || undefined], m)) continue;
    if (
      !of &&
      SEVERAL.test(head) &&
      !(from && Math.abs(from / sum - 1) < 0.03) &&
      /\b(?:more than one|several|as many as|tick all|all that apply)\b/i.test(wrote(m))
    )
      continue; // Out of how many isn't said anywhere.
    out.push({ how: "count", name: N.name, n: c.name, rows: got, tally: tallied(got), silent: 0, notes: [], ...(of ? { people: of } : {}) });
    break;
  }
  return out;
}

/** What one case is called, by the write-up: "ticket", "comment". */
export function caseOf(c: Counted, t: Table, m: Material): string {
  const all = c.people ?? c.tally.reduce((a, q) => a + q.n, 0),
    said1 = counted(wrote(m), all) ?? outOf(c.tally[0]!.n, m, 1)?.noun,
    head = c.n ? squash(c.n.replace(/_/g, " ")).toLowerCase() : "";
  if (
    said1 &&
    /(?:s|people|children|staff)$/.test(said1) &&
    !/^(?:s|times|minutes|hours|days|weeks|months|years|themes?|codes?|categories|reasons)$/.test(said1)
  )
    return single(said1);
  if (/^(?:words?|terms?|phrases?|hashtags?|lemmas?|tokens?)$/i.test(c.name)) return single(low(c.name));
  const of = /(?:number of|no\.? of|count of) (\w+)$|^(\w{3,}s)$/i.exec(head),
    word = of?.[1] ?? of?.[2];
  if (word && !/^(?:counts|times|totals|uses|hits)$/i.test(word)) return single(word.toLowerCase());
  return c.how === "count"
    ? "case"
    : t.rowName && !/^(?:row|id|name)$/i.test(t.rowName) && t.rowName.split(" ").length < 3 && c.how !== "long"
      ? low(t.rowName)
      : c.people
        ? "person"
        : "case";
}
/** What the categories are called: the answer's word, or the column's heading. */
export function kindOf(c: Counted, t: Table, rowIs?: string, rowsAre?: string): [string, string] {
  const bad = /^(?:row|name|item|label|id|value|column|answer|response)s?$/i,
    head = c.name ? low(squash(sayCol(t, c.name))) : "answer";
  if (rowIs && rowsAre && !bad.test(rowIs)) return [low(rowIs), low(rowsAre)];
  const one = (bad.test(head) && c.how !== "ticks") || head.split(" ").length > 3 ? "kind" : single(head);
  return [one, plural(one, 2)];
}

const WORDS = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const wordOf = (n: number): string => WORDS[n] || String(n);
/** How many of the first few a title or a write-up counts together: "Four categories make up 70%", "the top three". 0 when it speaks of none. */
export function fewIn(words: string, tally: readonly { n: number }[], all: number): number {
  let best = 0;
  const cum: number[] = [];
  tally.reduce((a, q, i) => (cum[i] = a + q.n), 0);
  for (const s of words.split(/(?<=[.!?])\s+|\n+/))
    for (let k = 2; k <= Math.min(12, tally.length / 2); k++) {
      if (!new RegExp(`(?<![\\d.,])(?:${esc(wordOf(k))}|${k})(?![\\d.,%])`, "i").test(s)) continue;
      const share = (100 * cum[k - 1]!) / all;
      if (
        written(s).some((w) =>
          w.unit === "%" ? Math.abs(w.v - share) <= 0.55 * 10 ** -w.dp || (w.bound === "~" && Math.abs(w.v - share) < 2) : w.v === cum[k - 1]!,
        ) ||
        (/\b(?:most of|(?:more than |over |about |nearly )?half|two[- ]thirds|three[- ]quarters|the majority)\b/i.test(s) &&
          share > 48 &&
          /\b(?:make|made|account|cover|bring|cause|first|top|only|just|biggest|commonest|few)\w*\b/i.test(s))
      ) {
        if (!best) best = k;
      }
    }
  return best;
}
/** The first rows of a list, where the finding names just them and the title gives what they make together: "Stock, wrong items and orders not ready: 84%". */
export function fewNamed(title: string, named: readonly string[], tally: readonly { name: string; n: number }[], all: number): number {
  const k = named.length;
  if (k < 2 || k > 8 || k >= tally.length || !tally.slice(0, k).every((q) => named.includes(q.name))) return 0;
  const n = tally.slice(0, k).reduce((a, q) => a + q.n, 0),
    share = (100 * n) / all;
  return written(title).some((w) => (w.unit === "%" ? Math.abs(w.v - share) <= 0.55 * 10 ** -w.dp : w.v === n)) ? k : 0;
}
const PART: Record<string, number> = {
  "three quarters": 75,
  "two thirds": 66.7,
  half: 50,
  third: 33.3,
  quarter: 25,
  fifth: 20,
  sixth: 16.7,
  tenth: 10,
};
/** A share said in words, as the least and the most it can mean: "almost a third" is from 27 to 33.5, "six in ten" from 56.7 to 63.3. */
export function portion(t: string): [number, number] | null {
  const m =
    /\b(?:(almost|nearly|just under|under|less than|close to|over|more than|just over|about|around|roughly) )?(?:(three[- ]quarters|two[- ]thirds|(?:a |one )?half|(?:a|one) (?:third|quarter|fifth|sixth|tenth))\b(?! (?:as|an?|past|term|hour|times|dozen)\b)|(one|two|three|four|five|six|seven|eight|nine)(?: [a-z]+)? (?:in|out of)(?: every)? (two|three|four|five|six|seven|eight|nine|ten)\b)/i.exec(
      t,
    );
  if (!m) return null;
  const n = (w: string) => ["", "one", ...WORDS.slice(2)].indexOf(w.toLowerCase()),
    b = m[4] ? n(m[4]) : 0,
    p = m[2]
      ? PART[
          m[2]
            .toLowerCase()
            .replace("-", " ")
            .replace(/^(?:a|one) /, "")
        ]!
      : (100 * n(m[3]!)) / b,
    near = b ? 34 / b : Math.max(2, p * 0.09),
    how = (m[1] ?? "").toLowerCase();
  return /^(?:almost|nearly|just under|under|less than|close to)$/.test(how)
    ? [p - (how === "under" || how === "less than" ? p : 2 * near), p + 0.5]
    : /over|more/.test(how)
      ? [p - 0.01, p + (how === "just over" ? 1.5 * near : Math.max(12, 3 * near))]
      : [p - near, p + near];
}
/** Where a few make up most and nobody has said how many: the fewest that hold two thirds, where they are under a third of the kinds. */
export function fewest(tally: readonly { n: number }[], all: number): number {
  let a = 0;
  const k = tally.findIndex((q) => (a += q.n) >= all * 0.66) + 1;
  return k >= 2 && k <= Math.min(8, tally.length * 0.3) ? k : 0;
}
export const colName = (t: Table, n?: string): string => (n ? sayCol(t, n) : ""),
  columnOf = colOf;
