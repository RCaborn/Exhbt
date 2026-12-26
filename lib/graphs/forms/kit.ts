import { byHalves, hadIt } from "./halves";
import { toldApart } from "./told-apart";
import { sameWord, wordsOf } from "../alike";
import { cap, fitRows, short } from "@/components/graphs/draw/kit";
import type { Box } from "@/components/graphs/draw/place";
import { r1 } from "@/components/graphs/draw/marks";
import { nice, scale, ticks, type Scale, type Tick } from "@/components/graphs/draw/scale";
import { EDGE, Graph, LEAD, LONG_UNIT, type Layer, type Line, type Scene, type Shade } from "@/components/graphs/draw/scene";
import { fill, number, unit as withUnit } from "@/components/graphs/draw/text";
import { normaliseUnit, unitFactor, squash } from "../num";
import type { Fact, PlotData, Recipe, Stated } from "../recipe";
import { PLOT_LIMITS } from "../limits";
import { has, sayCol } from "../col";
import type { Col, Table } from "../table";
import { type Written, written } from "../written";
import { read1 } from "./ones";
import type { Checked, Column, Form, Made, Mark, Told, Vouched } from "./types";

/** What the forms share: reading a table, tying words to numbers, finishing a graph, and drawing it. FORMS.md says which to reach for. */
export { cap, short, fitRows, r1, scale, ticks, nice, number, EDGE, LEAD, squash, has, sayCol };
export { median, mean, dateTicks } from "@/components/graphs/draw/scale";
export { footAxis, leftAxis, tickSize } from "@/components/graphs/draw/plane";
export { upright, level, R, BIG } from "@/components/graphs/draw/kit";
export { esc, plural, date, wrap } from "@/components/graphs/draw/text";
export { low, inside, list } from "../laid";
export { cellNumber } from "../num";
import { plainName } from "../num";

/* ---------------- reading a table ---------------- */

/** The columns of numbers a picture may use: none the engine made for itself, and at least `n` values in each. */
export const numbers = (t: Table, n = 2): Col[] => t.cols.filter((c) => !c.made && !!c.num && c.type !== "date" && t.n - c.gaps >= n);
/** The column that names each row, every name once: "Factor", "Site". Null where no column does. */
export const namer = (t: Table): Col | null =>
  t.cols.find(
    (c) =>
      !c.made &&
      (c.type === "label" || (c.type === "group" && !c.num)) &&
      c.raw.length === t.n &&
      new Set(c.raw.filter(Boolean).map((r) => r.toLowerCase())).size === c.raw.filter(Boolean).length &&
      c.raw.filter(Boolean).length > 1,
  ) ?? null;
/** The first column whose heading reads so, among those not taken yet. */
export const headed = (cols: readonly Col[], re: RegExp, taken: readonly (Col | null | undefined)[] = []): Col | undefined =>
  cols.find((c) => !taken.includes(c) && (re.test(c.name) || (!!c.say && re.test(c.say))));
export const colOf = (t: Table, name?: string): Col | undefined => t.cols.find((c) => c.name === name);
/** What a reader is told a column is: its name in the write-up's words, where codes.ts found them. */
export const wordsFor = (c: Col): string => c.say ?? plainName(c.name);
/** The table's rows a person hasn't ruled out, by number. */
export const kept = (t: Table): number[] => Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0);

/** The chosen rows as the picture's own data: one column for each part, and named by its part, so that a drawing asks for `g.val("est")`. A label becomes a column of names (`levels`). */
export function take(t: Table, parts: Record<string, string>, rows: readonly number[] = kept(t)): PlotData {
  return {
    rows: rows.length,
    cols: Object.entries(parts).flatMap(([part, name]): Column[] => {
      const c = colOf(t, name);
      return c ? [column(c, part, rows)] : [];
    }),
  };
}
function column(c: Col, name: string, rows: readonly number[]): Column {
  if (c.type === "date") return { name, type: "date", v: rows.map((i) => (has(c, i) ? c.num![i]! : null)) };
  if (c.type === "number" || (c.type === "order" && !c.levels) || (c.type === "group" && c.num && !c.levels))
    return {
      name,
      type: "number",
      dp: c.dp,
      ...(c.unit ? { unit: c.unit } : {}),
      v: rows.map((i) => (has(c, i) ? Math.round(c.num![i]! * 10 ** c.dp) : null)),
    };
  const word = (i: number) => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : squash(c.raw[i] ?? "")),
    seen = new Set(rows.map(word).filter(Boolean)),
    levels = c.levels ? c.levels.filter((l) => seen.has(l)) : [...seen];
  return {
    name,
    type: "group",
    levels,
    v: rows.map((i) => {
      const k = levels.indexOf(word(i));
      return k < 0 ? null : k;
    }),
  };
}
/** A column code worked out: real numbers in, kept to `dp` decimals. */
export const made = (name: string, values: readonly (number | null)[], dp = 0, unit?: string): Column => ({
  name,
  type: "number",
  dp,
  ...(unit ? { unit } : {}),
  v: values.map((v) => (v === null ? null : Math.round(v * 10 ** dp))),
});
export const groups = (name: string, words: readonly (string | null)[], order?: readonly string[]): Column => {
  const levels = order ? [...order] : [...new Set(words.filter((w): w is string => !!w))];
  return { name, type: "group", levels, v: words.map((w) => (w === null ? null : levels.indexOf(w))) };
};
/** Whether a name is of several: "Women", "Nest boxes". "Text reminder" and "Species" aren't. */
export const isPlural = (w: string) => /(?:^|\s)(?:people|children|women|men)$|[^su]s$|[^aiou]us$/i.test(w) && !/is$/i.test(w);
/** What a list of names is called over a table where the answer has no word for one of them: the file's own heading. Nothing where that is blank or a program's word for any list ("term", "Unnamed: 0"), and then the caller has a plain one. */
export const listCalled = (t: Table, heading: string | undefined): string =>
  !heading ||
  /^\W*(?:(?:name|row|term|label|variable|var|param(?:eter)?|covariate|coef(?:ficient)?|x|index|id|column|col|unnamed)s?[\s_:.]*\d*)?\W*$/i.test(
    heading,
  )
    ? ""
    : cap(sayCol(t, heading));
/** "Metres: 290". A yes or a no is written with its heading already, "Used again: yes", and isn't given it twice. */
export const headedOnce = (heading: string, value: string): string =>
  value.toLowerCase().startsWith(`${heading.toLowerCase()}:`) ? value : `${heading}: ${value}`;
/** What each part is called: the column's heading in words. */
export const namesOf = (t: Table, parts: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(parts).map(([p, n]) => [p, cap(sayCol(t, n))]));

/* ---------------- asking a finished graph ---------------- */

/** A row's word in a column of names: "In a society". */
export const word = (g: Graph, part: string, i: number): string => {
  const c = g.col(part),
    k = c?.v?.[i];
  return k === null || k === undefined ? "" : (c!.levels?.[k] ?? "");
};
/** The rows whose name the recipe draws dark. */
export const dark = (g: Graph, part = "name"): number[] => {
  const want = g.r.strongs ?? [];
  return Array.from({ length: g.n }, (_, i) => i).filter((i) => want.includes(word(g, part, i)));
};
/** A setting the form kept on the recipe, with its type. */
export const set = <T extends string | number | boolean | string[] | number[]>(g: Graph, key: string, other: T): T => {
  const v = g.r.set?.[key];
  return v === undefined || typeof v !== typeof other ? other : (v as T);
};
/** A number as the picture prints it, with its unit: "4.4", "12 min", "£1,250". */
export const say = (v: number, dp = 0, unit?: string): string => withUnit(number(v, dp), unit);
/** "2.4 to 8.2": the word, never a dash, which a number below nothing would make unreadable. */
export const span = (a: number, b: number, dp = 0, unit?: string): string =>
  unit && /^(?:[%°]|°C)$/.test(unit)
    ? `${number(a, dp)} to ${say(b, dp, unit)}`
    : unit && /^[£$€]/.test(unit)
      ? `${say(a, dp, unit)} to ${say(b, dp, unit)}`
      : `${number(a, dp)} to ${say(b, dp, unit)}`;
/** Decimals enough to tell the numbers of a picture apart, and no more than the file has: 4.408 prints as 4.4, 0.052 as 0.05. */
export const plainDp = (vs: readonly number[], own: number): number => {
  const big = Math.max(...vs.map(Math.abs), 0);
  return Math.min(own, big >= 100 ? 0 : big >= 1 ? 1 : big >= 0.1 ? 2 : 3);
};

/* ---------------- words and the numbers in them ---------------- */

const content = (s: string) => wordsOf(s).filter((w) => !w.small && w.n === undefined);
/** The decimals a number was written with, and how large one step of the last of them is: "4.4" is known to 0.1, "42K" to 1,000. */
const stepOf = (text: string, v: number): number => {
  const m = /\d[\d,]*(?:\.(\d+))?|\.(\d+)/.exec(text),
    typed = Number(m?.[0].replace(/,/g, "")),
    k = m && typed && v ? Math.abs(v) / typed : 1;
  return 10 ** -(m?.[1] ?? m?.[2] ?? "").length * (Number.isFinite(k) ? k : 1);
};
/** "14 minutes" and a scale in "min" are one unit. */
const unitKey = (u: string): string => {
  const n = normaliseUnit(u),
    l = n.toLowerCase().replace(/s$/, "");
  return Object.keys(LONG_UNIT).find((k) => LONG_UNIT[k]!.replace(/s$/, "") === l) ?? n;
};
export const unitsAgree = (said?: string, own?: string): boolean => {
  if (!said) return own !== "%";
  if (!own) return said !== "%" && !/^[£$€]/.test(said);
  // "840 degrees" of a column in °C.
  if (normaliseUnit(said) === "\u00b0" && /^\u00b0/.test(normaliseUnit(own))) return true;
  return unitKey(said) === unitKey(own) || unitFactor(said, own) === 1 /* "61.6 minutes" of a column in min */;
};

/** What follows the number of a time of day: "6 pm", "5 to 7 pm", "6 in the evening". */
const CLOCK =
  /^(?::\d\d)?\s?(?:[ap]\.?m\b|o['\u2019]clock|(?:to|and|until|-|\u2013)\s?\d{1,2}(?::\d\d)?\s?[ap]\.?m\b|(?:in the (?:early )?(?:morning|afternoon|evening)|at night)\b)/i;

/** Words with their numbers tied: each one a `{F1}` that an edit works out again, or a `{S1}` the write-up gives as written. `loose` holds those that are neither: words with any of these can't stand. */
export type Bound = { words: string; loose: string[] };
/**
 * Ties the numbers in a graph's words to the picture's own. One of these serves the title, the note and the line about the test together, so that a
 * number given twice is one fact. A number is tied at the precision it was written with: 4.4 to 4.408, and 4 too, but never 1 to 1.26, which is a quarter more. Where two of the picture's numbers would do, the
 * one whose words stand nearest wins, and then the one the form lists first.
 */
/* ---------------- a share said in words ---------------- */

const COUNTS: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    twelve: 12,
    twenty: 20,
  },
  PIECE: Record<string, number> = { half: 50, third: 33.3, quarter: 25, fifth: 20, tenth: 10 },
  N = Object.keys(COUNTS).join("|");
const PORTION = new RegExp(
  `\\b(?:(nearly|almost|just under|not quite|under|less than|just over|over|more than|about|around|roughly|only|exactly)\\s)?(?:(?:(a|one|two|three|four)\\s)?(half|third|quarter|fifth|tenth)(s)?|(${N})\\sin\\s(?:every\\s)?(${N}))\\b`,
  "gi",
);
/** "Cut by half" is a change, "the first half" a stretch of time and "half the price" a ratio: none of them is a part of a whole. */
const NO_PART = /(?:\b(?:first|second|third|last|other|each|every|per|and a|top|bottom|next|final|by|in|to|times|twice)|\d)\s$/i,
  NOT_OF =
    /^(?:-|\s(?:way|an?\b|hour|past|day|term|time|mile|year|marathon|dozen|century|as\b|the (?:price|size|time|speed|cost|number|rate|amount|length|height|weight|distance|usual|normal)\b|to\b|later|longer|higher|lower|less|fewer|faster|slower|again|that|hearted|place|finisher))/i;
export type Portion = {
  at: number;
  end: number;
  text: string;
  /** Whether a share, in percent, is what the words say. */ holds: (share: number) => boolean;
};
/** "Nearly half", "two thirds", "nine in ten", wherever words give a part of a whole. */
export function portions(words: string): Portion[] {
  return [...words.matchAll(PORTION)].flatMap((q) => {
    const at = q.index,
      end = at + q[0].length,
      how = (q[1] ?? "").toLowerCase(),
      n = COUNTS[(q[2] ?? "").toLowerCase()] ?? 1,
      piece = (q[3] ?? "").toLowerCase(),
      many = COUNTS[(q[6] ?? "").toLowerCase()];
    if (NO_PART.test(words.slice(0, at)) || NOT_OF.test(words.slice(end))) return [];
    if (piece ? (piece === "half" ? n > 1 || !!q[4] : !q[2] || n > 1 !== !!q[4]) : COUNTS[q[5]!.toLowerCase()]! >= many!) return [];
    const p = piece ? Math.round(PIECE[piece]! * n * 10) / 10 : (100 * COUNTS[q[5]!.toLowerCase()]!) / many!,
      off = piece ? { half: 4, third: 4, quarter: 3, fifth: 2.5, tenth: 1.7 }[piece]! : Math.min(4, 100 / many! / 3);
    const holds = /^(?:nearly|almost|just under|not quite)$/.test(how)
      ? (x: number) => x < p + 0.5 && x > p - 8
      : /^(?:under|less than)$/.test(how)
        ? (x: number) => x < p + 0.5 && x > p - 12
        : /^(?:just over|over|more than)$/.test(how)
          ? (x: number) => x > p - 0.5 && x < p + (how === "just over" ? 8 : 12)
          : (x: number) => Math.abs(x - p) <= (/^(?:about|around|roughly)$/.test(how) ? off + 1 : off);
    return [{ at, end, text: q[0], holds }];
  });
}
/** What a number is as a share, in percent: one already, or a count out of its whole. */
const shareOf = (f: Vouched): number | null => (f.unit === "%" ? Math.abs(f.value) : f.of ? (100 * Math.abs(f.value)) / f.of : null);
/** A share in words after an edit: as it was while it still holds, the number where the words go on with "of", and nothing where they can't be put right. */
export function portionAgain(text: string, f: Vouched, of: boolean): string | null | undefined {
  const [q] = portions(text);
  if (!q || q.text !== text) return undefined;
  const now = shareOf(f);
  return now === null ? null : q.holds(now) ? text : of ? `${Math.round(now)}%` : null;
}

/** A length of time the title doesn't speak of as one: in "12 Acts gave protection and 5 took it away" the 5 counts Acts, although 5 years is the longest gap too. */
function unsaidTime(f: Vouched, words: string): boolean {
  const [unit] = /^(?:year|month|week|day|hour|minute|second|decade)(?=s?\b)/i.exec(f.says) ?? [];
  return !!unit && !new RegExp(`\\b${unit}(?:s|ly)?\\b`, "i").test(words);
}

/** What the groups of a picture are called. A list of thousands of names is no list of groups. */
export const callings = (d: PlotData | null | undefined): string[] =>
  (d?.cols ?? []).flatMap((c) => (c.levels && c.levels.length <= 60 ? c.levels : []));
/** What stands before a number that is no share: a chance, a correlation, a spread. */
const NO_SHARE =
  /(?<!\p{L})(?:p|r|r2|r\u00b2|rho|\u03c1|alpha|\u03b1|kappa|\u03ba|d|g|f|t|z|sd|se|correlation|coefficient|significance|probability)(?:[- ]?values?)?\s*(?:=|<|>|\u2264|\u2265|:|of|is|was|at)?\s*[-\u2212]?$/iu;
export class Ties {
  readonly facts: Fact[] = [];
  readonly stated: Stated[] = [];
  constructor(
    private readonly vouched: readonly Vouched[],
    /** The write-up, for numbers the picture doesn't hold. */ private readonly text: string,
    private readonly table = "",
    /** What the picture's groups are called, "100 mm" and "Year 2" among them: a number in a name is no number of the picture's. */ private readonly names: readonly string[] = [],
    /** Which of the picture's numbers one number of the words can't be, by the words round it. */ private readonly bars: (
      f: Vouched,
      w: Written,
      words: string,
    ) => boolean = () => false,
  ) {}
  private near(words: string, at: number, end: number, says: string): number {
    // A unit that the fact says twice still counts once: "5.75 m from the window wall 5.75 m" is no nearer to another "m" for it.
    const mine = content(says).filter((w, k, all) => w.w.length > 2 || all.findIndex((x) => x.w === w.w) === k),
      l = content(words.slice(0, at)).reverse(),
      r = content(words.slice(end)),
      part = (list: ReturnType<typeof content>) =>
        mine.reduce((n, w) => {
          const k = list.findIndex((x) => sameWord(x, w) >= 0.8 || x.w === w.w);
          return n + (k < 0 ? 0 : 1 / (1 + k * 0.4));
        }, 0);
    return part(l) + part(r);
  }
  tie(words: string): Bound {
    const loose: string[] = [];
    let out = "",
      from = 0,
      of: number | undefined,
      whole: string | undefined;
    // "60-64" is the name of a step, and neither of its ends is a number of the picture.
    const done: [number, number][] = [
        // "18-24s" are the people of the step "18-24".
        ...words.matchAll(/(?<![\w.,])[\u00a3$\u20ac]?\d[\d,.]*k?[-\u2013][\u00a3$\u20ac]?\d(?:[\d,.]*\d)?k?(?=s\b|(?![\w%]))/g),
      ]
        .filter((m) => {
          const t = m[0].replace("-", "\u2013");
          // The file may write the step with a hyphen.
          return this.vouched.some((v) =>
            ` ${v.says} `
              .replace(/,/g, " ")
              .replace(/(?<=\d)-(?=[\u00a3$\u20ac]?\d)/g, "\u2013")
              .includes(` ${t} `),
          );
        })
        .map((m): [number, number] => [m.index, m.index + m[0].length])
        .concat(
          // "Over-55s" and "65 and over" are the steps "55+" and "65+".
          this.names.flatMap((n) => {
            const from = /^(\d+)\s?\+$/.exec(n.trim())?.[1];
            return from
              ? [
                  ...words.matchAll(
                    new RegExp(`(?<![\\w.,])(?:over[- ]${from}s?|${from}(?:\\+|s? (?:and|or) (?:over|older|above)))(?![\\w%])`, "gi"),
                  ),
                ].map((m): [number, number] => [m.index, m.index + m[0].length])
              : [];
          }),
          this.names
            .filter((n) => /\d/.test(n) && /[a-z]{2}/i.test(n))
            .flatMap((n) =>
              [
                ...words.matchAll(
                  new RegExp(
                    `(?<![\\w.,])${n
                      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
                      .replace(/[\s\u00a0]+/g, "[\\s-]?")
                      .replace(/s$/, "s?")}(?!\\w)`,
                    "gi",
                  ),
                ),
              ].map((m): [number, number] => [m.index, m.index + m[0].length]),
            ),
        ),
      parts = portions(words).flatMap((q) => {
        // "Half had failed by day 540": the half is what the day is of, and no share the picture could give.
        if (this.vouched.some((v) => ` ${v.says.toLowerCase()} `.includes(` ${q.text.toLowerCase().replace(/^\S+ (?=half)/, "")} `))) return [];
        const f = this.vouched
          .flatMap((v, k) => {
            const s = shareOf(v);
            return s !== null && q.holds(s) ? [{ v, k, n: this.near(words, q.at, q.end, v.says) }] : [];
          })
          .sort((a, b) => b.n - a.n || a.k - b.k)[0];
        if (f && f.n > 0) {
          done.push([q.at, q.end]);
          return [{ ...q, f: f.v }];
        }
        if (
          /^\sof\b/.test(words.slice(q.end)) &&
          this.vouched.some((v) => shareOf(v) !== null) &&
          !written(this.text).some((w) => w.unit === "%" && q.holds(Math.abs(w.v)))
        ) {
          loose.push(q.text);
          done.push([q.at, q.end]);
        }
        return [];
      }),
      said = (to: number) => {
        while (parts.length && parts[0]!.at <= to) {
          const q = parts.shift()!,
            had = this.facts.find((x) => x.key === q.f.key && x.text === q.text),
            id = had?.id ?? `F${this.facts.length + 1}`;
          if (!had) this.facts.push({ id, kind: "value", table: this.table, cols: [], value: q.f.value, text: q.text, from: "all", key: q.f.key });
          out += `${words.slice(from, q.at)}{${id}}`;
          from = q.end;
        }
      };
    for (const w of written(words)) {
      if (done.some(([a, b]) => w.at >= a && w.at < b)) continue;
      said(w.at);
      const typed = words.slice(w.at, w.end),
        spelt = !/\d/.test(typed);
      if (w.at < from || (spelt && Math.abs(w.v) < 2) || (w.v <= 24 && Number.isInteger(w.v) && CLOCK.test(words.slice(w.end)))) continue;
      const put = (t: string) => {
        out += words.slice(from, w.at) + t;
        from = w.end;
      };
      // "Week 26" and "55 and over" name a place in the picture, and the 5 of "3 of 5" came with the 3.
      const before = /([A-Za-z]+)[\s-]$/.exec(words.slice(0, w.at))?.[1]?.toLowerCase();
      if (before && this.vouched.some((f) => ` ${f.says.toLowerCase()} `.includes(` ${before} ${typed.toLowerCase()} `))) continue;
      const after = /^\s([A-Za-z]+)/.exec(words.slice(w.end))?.[1]?.toLowerCase();
      if (after && this.vouched.some((f) => ` ${f.says.toLowerCase()} `.includes(` ${typed.toLowerCase()} ${after} `))) continue;
      const step = spelt ? 1 : stepOf(typed, w.v),
        hold = (f: Vouched) => {
          const had = this.facts.find((q) => q.key === f.key && q.text === typed),
            id = had?.id ?? `F${this.facts.length + 1}`;
          if (!had) this.facts.push({ id, kind: "value", table: this.table, cols: [], value: f.value, text: typed, from: "all", key: f.key });
          put(`{${id}}`);
        };
      if (of !== undefined && w.v === of && /\bof\s(?:the |all |its )?$/.test(words.slice(0, w.at))) {
        of = undefined;
        const all = whole ? this.vouched.find((f) => f.key === whole) : undefined;
        if (all) hold(all);
        continue;
      }
      const fits = this.vouched.filter(
          (f) =>
            !this.bars(f, w, words) &&
            unitsAgree(w.unit, f.unit) &&
            (w.v === f.prints ||
              Math.abs(Math.abs(f.value) - Math.abs(w.v)) <=
                Math.min(step * 0.5, /\d\.\d/.test(typed) ? Infinity : Math.max(Math.abs(w.v) * 0.12, 1e-9)) + 1e-9) &&
            (w.v >= 0 || f.value < 0),
        ),
        best = fits
          .map((f, k) => ({ f, k, n: this.near(words, w.at, w.end, f.says) }))
          .sort((a, b) => Number(unsaidTime(a.f, words)) - Number(unsaidTime(b.f, words)) || b.n - a.n || a.k - b.k)[0]?.f;
      if (best) {
        hold(best);
        whole = best.whole;
        of = best.of;
        continue;
      }
      const own = written(this.text),
        there =
          own.find((q) => Math.abs(Math.abs(q.v) - Math.abs(w.v)) < 1e-9 && unitsAgree(w.unit, q.unit === "%" ? "%" : w.unit)) ??
          // "78%" is the write-up's 77.9% said shorter, and "17%" its 17.4%. Under ten a rounding that moves it by more than two parts in a hundred is another number.
          own.find(
            (q) =>
              q.dp > w.dp &&
              q.unit === w.unit &&
              Math.abs(Number(Math.abs(q.v).toFixed(w.dp)) - Math.abs(w.v)) < 1e-9 &&
              Math.abs(Math.abs(q.v) - Math.abs(w.v)) <= (Math.abs(w.v) >= 10 ? 0.05 : 0.02) * Math.abs(q.v),
          ) ??
          // "84% of planned work" is the write-up's "SPI = 0.84". A chance of 0.84, or a correlation, is no share of anything, and neither is a bare 0.800 among the
          // cells of a table: a word has to stand before it.
          (w.unit === "%"
            ? own.find(
                (q) =>
                  !q.unit &&
                  q.dp > 1 &&
                  Math.abs(q.v) < 2 &&
                  Math.abs(100 * Math.abs(q.v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9 &&
                  /\p{L}[^\d\n]{0,14}$/u.test(this.text.slice(Math.max(0, q.at - 40), q.at)) &&
                  !NO_SHARE.test(this.text.slice(0, q.at)),
              )
            : undefined);
      if (!there) {
        loose.push(typed);
        continue;
      }
      if (spelt) continue;
      const s = this.stated.find((q) => q.text === typed),
        id = s?.id ?? `S${this.stated.length + 1}`;
      if (!s) this.stated.push({ id, text: typed, value: w.v, quote: quoted(this.text, there.at, there.end) });
      put(`{${id}}`);
    }
    said(words.length);
    return { words: out + words.slice(from), loose };
  }
}
/** The most letters of a write-up that are kept on either side of a number. */
const ROUND = 110;
/**
 * What the write-up says round a number, for the student to know it by: its sentence, or the row of the table it stands in. A long one is cut between two words, and
 * says so with an ellipsis.
 */
export function quoted(text: string, at: number, end: number): string {
  const line = text.lastIndexOf("\n", at - 1) + 1,
    next = text.indexOf("\n", end),
    stop = next < 0 ? text.length : next,
    // "2.5 m." ends a sentence before a capital, and "approx. 3" doesn't.
    ends = [...text.slice(line, stop).matchAll(/[.!?][\u201d\u2019"')\]]*\s+(?=[\p{Lu}\u201c\u2018"'(])/gu)].map((m) => line + m.index + m[0].length);
  let a = Math.max(line, ...ends.filter((k) => k <= at)),
    b = Math.min(stop, ...ends.filter((k) => k >= end));
  const early = at - a > ROUND,
    late = b - end > ROUND;
  if (early) a = text.slice(0, at).search(new RegExp(`(?<=\\s)\\S[^\\n]{0,${ROUND}}$`)) >>> 0;
  if (late) b = end + (/^[^\n]*(?=\s)/.exec(text.slice(end, end + ROUND))?.[0].length ?? 0);
  return `${early ? "\u2026 " : ""}${squash(text.slice(a, b))}${late ? " \u2026" : ""}`;
}
/** One piece of words tied on its own. */
export const bind = (words: string, facts: readonly Vouched[], text = ""): Bound & { facts: Fact[]; stated: Stated[] } => {
  const t = new Ties(facts, text),
    b = t.tie(words);
  return { ...b, facts: t.facts, stated: t.stated };
};

/** The names a title is about: those the answer picked, or those it says in words no other name has. */
export function about(names: readonly string[], title: string, strong: readonly string[] = []): string[] {
  const had = hadIt(names, title);
  if (had && !(strong.length === 1 && names.some((n) => n !== had && squash(n).toLowerCase() === squash(strong[0]!).toLowerCase()))) return [had];
  const two = byHalves(names, title, namesIn);
  if (two && (!strong.length || strong.some((q) => two.some((n) => squash(n).toLowerCase() === squash(q).toLowerCase())))) return two;
  const low = (s: string) => squash(s).toLowerCase(),
    given = names.filter((n) => strong.some((s) => low(s) === low(n)));
  if (given.length && given.length < names.length) return given.slice(0, 2);
  const set = setIn(names, title, strong);
  return set.length ? set : namesIn(names, title).slice(0, 2);
}
/** Rows that share the first part of their name, "Warm, 1" and "Warm, 2", are dark together where a title is about the warm ones and says neither by itself. */
function setIn(names: readonly string[], title: string, strong: readonly string[]): string[] {
  const cut = names.map((n) => /^(.+), ([^,]+)$/.exec(squash(n))),
    sets = [...new Set(cut.map((c) => c?.[1] ?? ""))];
  if (names.length < 4 || cut.some((c) => !c) || sets.length < 2 || sets.length > names.length / 2) return [];
  const low = (q: string) => squash(q).toLowerCase(),
    T = ` ${low(title)} `,
    one = sets.filter((q) => strong.some((n) => low(n) === low(q))),
    said = one.length ? one : namesIn(sets, title);
  if (said.length !== 1) return [];
  const its = names.filter((_, i) => cut[i]![1] === said[0]);
  return its.length <= 4 && !its.some((n) => T.includes(` ${low(n)} `) || T.includes(` ${low(n).replace(",", "")} `)) ? its : [];
}
/**
 * The names a title says. One said in full comes before one that only shares a word with it: "Food sales and wages" is about those two, although "Drinks sales" is a row as
 * well, and "Not enough supervisor time was the commonest placement theme" isn't about the row "Placement not ready".
 */
export function namesIn(names: readonly string[], title: string): string[] {
  const apart = toldApart(names, title);
  if (apart) return apart;
  const T = content(title),
    same = (a: ReturnType<typeof content>[number], b: ReturnType<typeof content>[number]) =>
      a.w === b.w || (a.w.length > 3 && b.w.length > 3 && sameWord(b, a) >= 0.8),
    W = names.map((n) => {
      const all = content(n),
        said = all.filter((w) => !/^(?:not|no|non|never)$/.test(w.w));
      return said.length ? said : all;
    }),
    used = new Set<number>(),
    full = new Set<number>(),
    /* "Trial A" is a trial and its letter: "seven trials", or "a little in seven trials", is about none of them by itself. */
    coded = (k: number) => {
      const code = /\s([A-Za-z])$/.exec(names[k]!.trim())?.[1];
      return !!code && !new RegExp(`(?<![\\w'])${code}(?![\\w'])`).test(title.replace(/^\s*A\s|(?<=\s)a(?=\s)/g, " "));
    };
  for (const k of names.map((_, k) => k).sort((a, b) => W[b]!.length - W[a]!.length)) {
    if (names.length > 1 && coded(k)) continue;
    const at = W[k]!.map((w) => T.findIndex((x, i) => !used.has(i) && same(w, x)));
    if (
      !at.length ||
      at.some((i) => i < 0) ||
      new Set(at).size < at.length ||
      W.some(
        (o, j) => j !== k && o.map((x) => x.w).join() === W[k]!.map((x) => x.w).join(),
      ) /* "Runner 1" to "Runner 11": "Runners" is about none of them by itself */
    )
      continue;
    at.forEach((i) => used.add(i));
    full.add(k);
  }
  const part = names.map((_, k) =>
      !full.has(k) &&
      !(names.length > 1 && coded(k) && content(names[k]!).length < 2) &&
      W[k]!.filter((w) => !W.some((o, j) => j !== k && o.some((x) => x.w === w.w))).some((w) =>
        T.some((x, i) => !(full.size && used.has(i)) && same(w, x)),
      )
        ? W[k]!.filter((w) => T.some((x) => same(w, x))).length / W[k]!.length
        : 0,
    ),
    sure = names.filter((_, k) => full.has(k) || part[k]! >= 0.6);
  return sure.length ? sure : names.filter((_, k) => part[k]! > 0);
}
/** Whether words say that the thing isn't sure: "could be chance", "no clear difference". */
export const doubts = (t: string): boolean =>
  /\b(?:chance|not? (?:clear|sure|certain)|unclear|uncertain|unsure|can't (?:tell|say)|might|may|no (?:real |clear )?(?:difference|link|effect|change)|made no|didn't|hardly)\b/i.test(
    t,
  );

/* ---------------- finishing a graph ---------------- */

export type Raw = {
  t: Table;
  data: PlotData;
  /** What each part is called (`namesOf`), with `row` and `rows` for what one record is: "factor" and "factors". */
  names: Record<string, string>;
  set?: Recipe["set"];
  /** The parts that are measured, the first of them the finding's. Left out, the first column of numbers. */
  y?: string[];
  /** Said behind the press, "How the data was read": what was left out and why. Words that say "left out" are said in view. */
  notes?: string[];
  /** The part whose words are what a title names. "name" when left out. */
  by?: string;
};
/**
 * The last step of every form: the words tied to the picture's numbers, the rows the title names drawn dark, and the form's own rules asked. The student's
 * title goes first. If it holds a number that is nowhere, or `means` faults it, the form's own title stands in. If that is faulted too there is no graph.
 */
export function finish(f: Form, q: Raw, told: Told, text: string): Made {
  const by = q.by ?? "name",
    names = q.data.cols.find((c) => c.name === by)?.levels ?? [],
    y =
      q.y ??
      q.data.cols
        .filter((c) => c.type === "number")
        .slice(0, 1)
        .map((c) => c.name),
    misses: string[] = [];
  const notes = [
    ...new Set([
      ...(q.t.notes ?? []).filter((n) => /\bleft out\b/.test(n)) /* rows the file's own reader dropped, by the write-up's word */,
      ...(q.t.recast ?? []),
      ...(q.notes ?? []),
    ]),
  ]
    .filter((n) => !(q.t.recast && /^(?:The|\d+) "[^"]*" rows? /.test(n)) /* the total of a table worked out here is drawn */)
    .slice(0, 8);
  const base: Recipe = {
    v: 1,
    form: f.id,
    ...(q.set ? { set: q.set } : {}),
    table: q.t.id,
    y,
    ...(names.length ? { by } : {}),
    names: q.names,
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: q.t.from,
    origin: "ai",
    misses,
    ...(notes.length ? { notes } : {}),
  };
  const dress = (title: string, strong: readonly string[], own: boolean): { g: Checked; loose: string[] } => {
    const strongs = about(names, title, strong),
      bare: Recipe = { ...base, ...(strongs.length ? { strongs } : {}) },
      ties = new Ties(
        f.facts(new Graph({ ...bare, title } /* what it speaks of says which of two equal numbers it means */, q.data)),
        `${text}\n${Object.values(q.names).join(". ")}` /* "their 100 m time", where the column is headed 100 m */,
        q.t.id,
        callings(q.data),
      ),
      t = ties.tie(title),
      n = !own && told.note?.text ? ties.tie(told.note.text) : null,
      s = told.tested ? new Ties([], text).tie(told.tested) : null;
    return {
      loose: t.loose,
      g: {
        recipe: {
          ...bare,
          title: t.words,
          ...(own ? { origin: "code" } : {}),
          ...(n && !n.loose.length ? { note: n.words, ...(told.note!.on ? { noteOn: told.note!.on } : {}) } : {}),
          ...(s && !s.loose.length ? { tested: told.tested } : {}),
          facts: ties.facts.slice(0, PLOT_LIMITS.facts),
          stated: ties.stated,
        },
        data: q.data,
      },
    };
  };
  const first = dress(told.title, told.strong, false),
    judge = (d: typeof first, title: string) =>
      d.loose.length
        ? [{ rule: "M4" as const, what: `${d.loose.join(", ")} is nowhere in the picture or the write-up` }]
        : !title
          ? [{ rule: "M1" as const, what: "no title" }]
          : f.means(new Graph(d.g.recipe, q.data), { title, text }),
    a = judge(first, told.title);
  if (!a.length) return { g: first.g };
  misses.push(...a.map((x) => `${x.rule}: ${x.what}`));
  const title = f.own(new Graph(first.g.recipe, q.data)),
    next = dress(title, [], true),
    b = judge(next, title);
  if (!b.length) return { g: next.g };
  return {
    miss: b.map((x) => `${x.rule}: ${x.what}`).join("; "),
    ...([...b, ...a].find((x) => "ask" in x && x.ask) ? { ask: [...b, ...a].map((x) => ("ask" in x ? x.ask : undefined)).find(Boolean) } : {}),
  };
}

/* ---------------- scales ---------------- */

/** A scale and the numbers to print along it. */
export type Axis = { at: Scale; ticks: Tick[] };
const PART: Record<number, string> = { 0.5: "\u00bd", 0.25: "\u00bc", 0.125: "\u215b" };
/** For ratios: each step along is so many times the last, and 1 is always on it. "½ 1× 2× 4×". */
export function ratioScale(lo: number, hi: number, a: number, b: number, most = 7): Axis {
  const L = Math.min(lo, 1),
    H = Math.max(hi, 1),
    pad = Math.max((H / L) ** 0.03, 1.02),
    at = scale(L / pad, H * pad, a, b, true);
  for (const by of [2, 4, 10, 100, 1000]) {
    const p0 = Math.ceil(Math.log(L / pad) / Math.log(by) - 1e-9),
      p1 = Math.floor(Math.log(H * pad) / Math.log(by) + 1e-9),
      n = p1 - p0 + 1;
    if (n > most) continue;
    if (n < 3 && by === 2) break;
    return {
      at,
      ticks: Array.from({ length: n }, (_, k) => by ** (p0 + k)).map((v) => ({
        v,
        text: PART[v] ?? `${number(v, v < 1 ? Math.min(4, Math.ceil(-Math.log10(v))) : 0)}\u00d7`,
      })),
    };
  }
  return { at, ticks: ticks(L / pad, H * pad, Math.min(most, 5)).map((t) => ({ v: t.v, text: `${t.text}\u00d7` })) };
}
/** For amounts and differences, out to round numbers. With `zero`, nought is on it. */
export function plainScale(lo: number, hi: number, a: number, b: number, o: { zero?: boolean; n?: number; unit?: string } = {}): Axis {
  const [L, H] = nice(o.zero ? Math.min(lo, 0) : lo, o.zero ? Math.max(hi, 0) : hi, o.n ?? 5),
    at = scale(L, H, a, b),
    T = ticks(L, H, o.n ?? 5);
  return {
    at,
    ticks: T.map((t, i) => ({ v: t.v, text: o.unit && (/^[%£$€°]/.test(o.unit) || i === T.length - 1) ? withUnit(t.text, o.unit) : t.text })),
  };
}

/* ---------------- drawing ---------------- */

/** Many fine lines as one path: any `d` made of M, L, H, V, h and v. One call for all the lines of one shade and one width keeps thousands of them small. */
/** The stretch of a long run that holds what the title is about, with its neighbours on both sides: the first place and how many. All of it where that is short enough. */
export function around(n: number, about1: readonly number[], most: number): [number, number] {
  if (n <= most) return [0, n];
  const L = [...about1].filter((k) => k >= 0 && k < n),
    a = Math.min(...L),
    b = Math.max(...L);
  if (!L.length) return [0, most];
  const mid = b - a < most ? (a + b) / 2 : L.sort((p, q) => p - q)[L.length >> 1]!;
  return [Math.max(0, Math.min(n - most, Math.round(mid - (most - 1) / 2))), most];
}
export const fine = (s: Scene, layer: Layer, shade: Shade, d: string, width = 1.4): void => {
  if (d) s.add(layer, `<path class="gx-l gx-fine gx-s-${shade}" style="--w:${r1(width)}px" d="${d}"/>`);
};
/** A range on a level line, with a short upright at each end. */
export function whisker(s: Scene, layer: Layer, shade: Shade, x0: number, x1: number, y: number, o: { width?: number; end?: number } = {}): void {
  const e = o.end ?? 4;
  fine(
    s,
    layer,
    shade,
    `M${r1(x0)} ${r1(y)}H${r1(x1)}${e ? `M${r1(x0)} ${r1(y - e)}V${r1(y + e)}M${r1(x1)} ${r1(y - e)}V${r1(y + e)}` : ""}`,
    o.width ?? 1.6,
  );
  s.room.hold({ x: x0 - 1, y: y - e - 1, w: x1 - x0 + 2, h: 2 * e + 2 }, "mark");
}
/** Dots of one shade, filled, or open where `open` says: a ring with the page showing through. */
export function dots(s: Scene, layer: Layer, shade: Exclude<Shade, "ink">, pts: [number, number][], r: number, open = false): void {
  s.marks(layer, shade, pts, r, { halo: !open });
  if (open && pts.length)
    s.add(layer, pts.map(([x, y]) => `<circle class="gx-under gx-fill" cx="${r1(x)}" cy="${r1(y)}" r="${r1(Math.max(0.8, r - 1.3))}"/>`).join(""));
  for (const [x, y] of pts) s.room.dot(x, y);
}
/** Lines of words with their middle at height `y`, at a known place. */
export const beside = (s: Scene, layer: Layer, lines: Line[], x: number, y: number, anchor: "start" | "middle" | "end" = "start"): Box =>
  s.write(layer, lines, x, y - s.size(lines).h / 2, anchor, { halo: true });
/** Words near a point, wherever nothing touches them, on as many lines as fit best and with a thin line back to the point when they stand off it. False when there is no clear place: say it another way. */
export function near(
  s: Scene,
  layer: Layer,
  text: string,
  to: { x: number; y: number; r?: number },
  within: Box,
  o: {
    bold?: boolean;
    big?: string;
    max?: number;
    far?: number;
    prefer?: [number, number];
    /** Marks that the words mustn't seem to name. */ others?: readonly (readonly [number, number])[];
  } = {},
): boolean {
  const max = o.max ?? (s.phone ? 130 : 190),
    w = o.bold ? ("b" as const) : ("r" as const),
    make = (m: number): Line[] => [
      ...(o.big ? [{ text: o.big, size: s.phone ? 21 : 25, weight: "f" as const }] : []),
      ...(text ? fitRows(s, text, m, w, 4).map((t) => ({ text: t, weight: w })) : []),
    ];
  return !!s.callout(layer, [max, max * 0.7, max * 1.6].map(make), { r: 4, ...to }, within, {
    far: o.far ?? 90,
    ...(o.prefer ? { prefer: o.prefer } : {}),
    ...(o.others ? { others: o.others, nearest: true } : {}),
    only: true,
  });
}
/** Words that stand under the picture: in view, or with `later` behind the press, where how it was drawn is told. */
/** "An hour", "a unit". */
export const an = (w: string) => `${/^(?:[aeio]|hour|u(?!ni|s))/i.test(w) ? "an" : "a"} ${w}`;
export const under = (s: Scene, text: string, later = false): void => {
  if (later) s.asides.push(text);
  else {
    s.said.push(text);
    s.keep.push(text);
  }
};
/** The marks that answer a pointer and the arrow keys. The keys go to those in `first` before the rest, which follow in the order given. */
export function answers(s: Scene, f: Form, g: Graph, marks: readonly Mark[], first: readonly number[] = []): void {
  const hot = marks.flatMap((m, i) => (first.includes(m.k) ? [i] : [])),
    at = new Set(hot);
  s.hits = {
    x: marks.map((m) => m.x),
    y: marks.map((m) => m.y),
    shade: marks.map((m) => m.shade),
    read: (i) => read1(g, f.press(g, marks[i]!.k)),
    steps: [...hot, ...marks.flatMap((_, i) => (at.has(i) ? [] : [i]))],
  };
}
/** The title as it reads, its numbers in place. */
export const titleOf = (g: Graph): string => fill(g.r.title, g.r);
/** Whether the title gives this very number: then it is the one to print large, and not another way of saying it. */
export const inTitle = (g: Graph, key: string): boolean => (g.r.facts ?? []).some((f) => f.key === key && g.r.title.includes(`{${f.id}}`));
