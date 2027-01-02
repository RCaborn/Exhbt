import type { AskedPlan } from "./asked-plan";
import type { Numbers } from "./asked-numbers";
import { akin } from "./forms/asked";
import { mean, median } from "@/components/graphs/draw/scale";
import { measured } from "./measure";
import { parseDay, squash, unitFactor } from "./num";
import { written, wordNumber, type Written } from "./written";

/**
 * The averages a finding speaks of, over the records they are averages of: "the mean score rose from 4.4 to 7.4" above a line for each of 27 students, "8.6 pupils
 * a lesson, and 14.2 after the change" on the dots of ten lessons. The numbers of the title are then on the picture, and every record still is.
 *
 * Nothing is averaged that nobody averaged. The finding or the title has to say at least two of the numbers, the rows of the picture have to give each of them back as it
 * is written, and the word has to stand beside them, or the write-up has to give them with three figures, or three of them in one sentence. Such numbers don't come out
 * by chance.
 */
export type Middle = {
  mid: "average" | "median" | "overall";
  /** The decimals they are written with. */ midDp: number;
  /** Each as it is written: 57.25 may be 57.2 or 57.3, and the picture says what the write-up says. */ midIs?: number[];
  /** Of the pairs only how far apart their averages are was said, "2.5 degrees higher on average", and only that is printed. */ midGap?: true;
  /** For lines: whose stretch each one is, and from where to where along the bottom. */
  midOf?: string[];
  midFrom?: number[];
  midTo?: number[];
  /** It is the middle of the marks, where each of those is an average already, and not of all the readings behind them. */ midMarks?: true;
  /** Of pairs: a row with only one of its numbers counts in that one's average. */ midAll?: true;
};
/** One stretch of one line, or one of the two sides of the pairs. */
type Part = { row: number; from: number; to: number };
type Way = { parts: Part[]; marks: boolean };
type Hit = { part: Part; v: number; dp: number; is: number; wanted: Written | null; exact: boolean; worded: boolean };

const WORD = {
    average: /\b(?:averag(?:e[ds]?|ing)|means?)\b/i,
    median: /\bmedians?\b/i,
    overall: /\b(?:overall|altogether|in all|in total|taken together|pooled|by weight|by volume|by value)\b/i,
  } as const,
  FEWEST = 3;

export function middleSaid(p: AskedPlan, n: Numbers, text: string): Middle | null {
  const paired = p.kind === "pairs" || p.kind === "sides";
  if (p.kind === "dots") return ofAll(p, n, text);
  if ((!paired && p.kind !== "lines") || n.days || n.clock || !n.at || n.pct || (paired && n.how)) return null;
  const own = measured(p.measure).unit,
    foot = footOf(p, n),
    /** "At 1 kHz" is a place along the bottom, and "about 1" is anything from a half to one and a half: neither is an average of these numbers. */
    fits = (w: Written) =>
      (!w.unit || (n.unit ? w.unit === n.unit : unitFactor(w.unit, foot) === null || unitFactor(w.unit, own) !== null)) &&
      0.5 * 10 ** -w.dp <= 0.06 * Math.abs(w.v),
    wanted = written(`${p.finding}\n${p.title}`).filter(fits),
    titled = written(p.title).filter(fits),
    sentences = text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d(])|\n+/u).map((s) => ({ s, w: written(s).filter(fits) })),
    said = [`${p.finding} ${p.title} ${p.measure} ${p.proof}`, ...sentences.map((q) => q.s)];
  let best: { hits: Hit[]; mid: Middle["mid"]; way: Way; score: number } | null = null;
  for (const mid of ["average", "median", "overall"] as const) {
    if (!said.some((s) => WORD[mid].test(s)) && mid === "median") continue;
    // "Wrong items went from 19.1% to 15.4% by weight": all that was wrong over all that was weighed, and no average of the days.
    if (mid === "overall" && (!n.per || paired)) continue;
    for (const way of paired ? sidesOf(n) : stretchesOf(p, n, text)) {
      if (mid === "overall" && way.marks) continue;
      const hits = way.parts.flatMap((part): Hit[] => {
        const all = valuesOf(n, part, way.marks, paired);
        if (all.length < (paired ? FEWEST : 2)) return [];
        const v = mid === "average" ? mean(all) : mid === "median" ? median(all) : together(n, part),
          is = (w: Written) => Math.abs(Math.abs(w.v) - Math.abs(v)) <= 0.5 * 10 ** -w.dp + 1e-9,
          want = wanted.find(is) ?? null,
          source = sentences.flatMap((q) => q.w.filter(is).map((w) => ({ w, worded: WORD[mid].test(q.s) }))),
          own = source.sort((a, b) => b.w.dp - a.w.dp)[0]?.w;
        if (!want && !own) return [];
        return [
          {
            part,
            v,
            dp: Math.max(own?.dp ?? 0, want?.dp ?? 0),
            is: Math.sign(v || 1) * Math.abs((own && own.dp >= (want?.dp ?? 0) ? own : want!).v),
            wanted: want,
            exact: !!own && figures(own) >= 3,
            worded: source.some((q) => q.worded) || (!!want && WORD[mid].test(said[0]!)),
          },
        ];
      });
      // Two different numbers of the finding, each borne out, and for a pair both its sides.
      const three = sentences.some((q) => new Set(q.w.filter((w) => hits.some((h) => h.is === w.v)).map((w) => w.v)).size > 2),
        good = hits.filter((h) => h.worded || h.exact || three),
        told = new Set(good.flatMap((h) => (h.wanted ? [h.wanted.v] : []))),
        // "Averages 66 pieces between 80 and 96 cm": one stretch of the only line, where the title gives its number and the word stands beside it.
        lone =
          !paired &&
          n.names.length === 1 &&
          way.parts.length === 1 &&
          good.length === 1 &&
          good[0]!.worded &&
          titled.some((w) => w.v === good[0]!.wanted?.v);
      if ((told.size < 2 && !lone) || (paired && good.length < way.parts.length)) continue;
      const score = told.size * 100 + good.filter((h) => h.exact).length * 10 - way.parts.length;
      if (!best || score > best.score) best = { hits: good, mid, way, score };
    }
  }
  if (!best)
    return p.kind === "pairs"
      ? (nearly(n, wanted, sentences) ?? gapSaid(p, n, wanted, sentences))
      : p.kind === "lines"
        ? linesApart(p, n, text, wanted, sentences)
        : null;
  const { mid, way } = best,
    hits = paired ? best.hits : needed(best.hits),
    // The file's readings were rounded before they were written down, so their average may miss the write-up's own, 19.83 against "averaged 19.9", by as much as that. It is
    // then printed with the decimals that both agree on: "20".
    missed = (h: Hit, dp: number): boolean =>
      dp > 0 &&
      n.dp > 0 &&
      sentences.some(
        (q) =>
          WORD[mid].test(q.s) &&
          !q.w.some((w) => w.dp >= dp && Math.abs(Math.abs(w.v) - Math.abs(h.v)) <= 0.5 * 10 ** -w.dp + 1e-9) &&
          q.w.some((w) => w.dp === dp && Math.abs(Math.abs(w.v) - Math.abs(h.v)) <= 0.5 * (10 ** -dp + 10 ** -n.dp) + 1e-9),
      );
  let dp = Math.min(4, Math.max(...hits.map((h) => h.dp)));
  while (hits.some((h) => missed(h, dp))) dp--;
  if (paired) return { mid, midDp: dp, midIs: hits.map((h) => h.is), ...(n.every ? { midAll: true as const } : {}) };
  return {
    mid,
    midDp: dp,
    midIs: hits.map((h) => h.is),
    midOf: hits.map((h) => n.names[h.part.row]!),
    midFrom: hits.map((h) => h.part.from),
    midTo: hits.map((h) => h.part.to),
    ...(way.marks ? { midMarks: true as const } : {}),
  };
}
/** "Halved in 2.1 hours on average", over a dot for each of six people: the average of them all. Only where the word stands beside a number that the dots give back. */
function ofAll(p: AskedPlan, n: Numbers, text: string): Middle | null {
  const v = n.v.filter((q): q is number => q !== null);
  if (n.how || n.of || n.pct || n.days || n.clock || v.length < 4 || new Set(n.row).size !== n.v.length) return null;
  const said = [p.title, p.finding, ...text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d(])|\n+/u)];
  for (const mid of ["average", "median"] as const) {
    const is = mid === "average" ? mean(v) : median(v),
      hit = (s: string) =>
        WORD[mid].test(s)
          ? written(s).find(
              (w) => (w.dp > 0 || Math.abs(w.v) >= 10) && (!w.unit || !n.unit || w.unit === n.unit) && Math.abs(w.v - is) <= 0.5 * 10 ** -w.dp + 1e-9,
            )
          : undefined,
      // The title or the finding has to give it, and the word may stand in the write-up.
      w =
        said.slice(0, 2).map(hit).find(Boolean) ??
        (written(`${p.title}\n${p.finding}`).some((q) => said.slice(2).some((s) => hit(s)?.v === q.v))
          ? said.slice(2).map(hit).find(Boolean)
          : undefined);
    if (w) return { mid, midDp: w.dp, midIs: [w.v] };
  }
  return null;
}
type Sentence = { s: string; w: Written[] };
/** The averages of the two sides, over the rows that have both. */
const bothOf = (n: Numbers): [number[], number[]] | null => {
  const way = sidesOf(n)[0];
  if (way?.parts.length !== 2) return null;
  const [a, b] = way.parts.map((q) => valuesOf(n, q, false, true));
  return a!.length >= FEWEST ? [a!, b!] : null;
};
/**
 * "4.35 for importance but only 2.97 for performance", where the 123 visitors who rated both give 4.34 and 2.97: the write-up counted in those who rated one. The picture
 * is of the 123, and prints theirs. The title then says the file's number as well, and the student is told (asked-draw.ts).
 */
function nearly(n: Numbers, wanted: readonly Written[], sentences: readonly Sentence[]): Middle | null {
  const both = bothOf(n);
  if (!both) return null;
  const v = both.map(mean),
    is = (w: Written, k: number) => figures(w) >= 3 && Math.abs(w.v - v[k]!) <= 0.5 * 10 ** -w.dp + 1e-9,
    close = (w: Written, k: number) => figures(w) >= 3 && Math.abs(w.v - v[k]!) <= 0.005 * Math.abs(v[k]!),
    in1 = (l: readonly Written[]) => [0, 1].some((k) => l.some((a) => is(a, k) && l.some((b) => b !== a && close(b, 1 - k))));
  return in1(wanted) && sentences.some((q) => in1(q.w))
    ? { mid: "average", midDp: Math.max(...wanted.filter((w) => close(w, 0) || close(w, 1)).map((w) => w.dp)) }
    : null;
}
/** "2.5 degrees higher on average": how far apart the two averages are, where neither of them is given. */
function gapSaid(p: AskedPlan, n: Numbers, wanted: readonly Written[], sentences: readonly Sentence[]): Middle | null {
  const both = bothOf(n);
  if (!both || both[0].length < 5) return null;
  const gap = Math.abs(mean(both[1]) - mean(both[0])),
    is = (w: Written) => w.v !== 0 && Math.abs(Math.abs(w.v) - gap) <= 0.5 * 10 ** -w.dp + 1e-9,
    w = wanted.find(is),
    said = [`${p.finding} ${p.title}`, ...sentences.filter((q) => q.w.some(is)).map((q) => q.s)];
  // A whole number is a gap by chance now and then, so it needs the word beside it in the write-up too.
  return w && said.some((s, k) => WORD.average.test(s) && (k > 0 || w.dp > 0)) ? { mid: "average", midDp: w.dp, midGap: true } : null;
}
/**
 * "Averaged over the four minutes the difference between surfaces was 7.0 mm": how far apart the averages of two lines are, where neither of them is given. Both are
 * drawn, each the whole length of its line, so that the title's number is the step between two numbers of the picture.
 */
function linesApart(p: AskedPlan, n: Numbers, text: string, wanted: readonly Written[], sentences: readonly Sentence[]): Middle | null {
  if (n.names.length !== 2) return null;
  for (const way of stretchesOf(p, n, text)) {
    const [a, b] = way.parts;
    if (way.parts.length !== 2 || !a || !b || a.row === b.row || a.from !== b.from || a.to !== b.to) continue;
    const v = way.parts.map((q) => mean(valuesOf(n, q, way.marks, false))),
      gap = Math.abs(v[0]! - v[1]!),
      is = (w: Written) => figures(w) > 1 && Math.abs(Math.abs(w.v) - gap) <= 0.5 * 10 ** -w.dp + 1e-9,
      w = wanted.find(is);
    if (!w || ![`${p.finding} ${p.title}`, ...sentences.filter((q) => q.w.some(is)).map((q) => q.s)].some((s) => WORD.average.test(s))) continue;
    // Written shorter the two may give another step than the title's, "53.7 and 46.6": then they have one decimal more.
    const step = (dp: number) => Math.abs(Number(v[0]!.toFixed(dp)) - Number(v[1]!.toFixed(dp))),
      dp = Math.abs(step(w.dp) - Math.abs(w.v)) < 1e-9 ? w.dp : w.dp + 1;
    return {
      mid: "average",
      midDp: Math.min(4, dp),
      midOf: way.parts.map((q) => n.names[q.row]!),
      midFrom: way.parts.map((q) => q.from),
      midTo: way.parts.map((q) => q.to),
      ...(way.marks ? { midMarks: true as const } : {}),
    };
  }
  return null;
}
const figures = (w: Written): number => w.text.replace(/[^\d]/g, "").replace(/^0+/, "").length;

/**
 * "26.8% in weeks 1 to 4, and 16.5% in weeks 5 to 10": the stretches the finding is about, and not every other one that the write-up averages too. The fewest that hold all
 * of its numbers, each with whatever other line has an average there.
 */
function needed(hits: readonly Hit[]): Hit[] {
  const same = (a: Part, b: Part): boolean =>
      Math.min(a.to, b.to) - Math.max(a.from, b.from) >= 0.75 * (Math.max(a.to, b.to) - Math.min(a.from, b.from)),
    left = new Set(hits.flatMap((h) => (h.wanted ? [h.wanted.v] : []))),
    out: Hit[] = [];
  while (left.size) {
    const sets = hits.map((h) => hits.filter((o) => same(h.part, o.part))),
      holds = (l: readonly Hit[]): number => new Set(l.flatMap((h) => (h.wanted && left.has(h.wanted.v) ? [h.wanted.v] : []))).size,
      most = sets.reduce((a, l) => (holds(l) > holds(a) ? l : a), sets[0]!);
    if (!holds(most)) break;
    for (const h of most) {
      if (!out.includes(h)) out.push(h);
      if (h.wanted) left.delete(h.wanted.v);
    }
  }
  return hits.filter((h) => out.includes(h));
}
/** The rate of a whole stretch: all of the one over all of the other. */
const together = (n: Numbers, part: Part): number => {
  const l = [...n.v.keys()].filter(
      (i) => n.v[i] !== null && !!n.per![i] && n.row[i] === part.row && n.at!.v[i]! >= part.from - 1e-9 && n.at!.v[i]! <= part.to + 1e-9,
    ),
    all = l.reduce((a, i) => a + n.per![i]!, 0);
  return all ? l.reduce((a, i) => a + n.v[i]! * n.per![i]!, 0) / all : NaN;
};
/** The numbers behind one part: of a side those rows that have a number on every side, as a change is only seen in them. */
function valuesOf(n: Numbers, part: Part, marks: boolean, paired: boolean): number[] {
  const at = n.at!.v,
    real = [...n.v.keys()].filter((i) => n.v[i] !== null && at[i] !== null);
  if (paired) {
    const sides = new Set(real.map((i) => at[i])).size,
      has = new Map<number, Set<number>>();
    for (const i of real) has.set(n.row[i]!, (has.get(n.row[i]!) ?? new Set()).add(at[i]!));
    return real.filter((i) => at[i] === part.from && (n.every || has.get(n.row[i]!)!.size === sides)).map((i) => n.v[i]!);
  }
  const mine = real.filter((i) => n.row[i] === part.row && at[i]! >= part.from - 1e-9 && at[i]! <= part.to + 1e-9);
  if (!marks) return mine.map((i) => n.v[i]!);
  const by = new Map<number, number[]>();
  for (const i of mine) by.set(at[i]!, [...(by.get(at[i]!) ?? []), n.v[i]!]);
  return [...by.values()].map((l) => (n.how === "median" ? median(l) : mean(l)));
}
const sidesOf = (n: Numbers): Way[] => {
  const sides = [...new Set(n.at!.v.filter((v): v is number => v !== null))].sort((a, b) => a - b);
  return sides.length === 2 || sides.length === 3 ? [{ marks: false, parts: sides.map((s) => ({ row: -1, from: s, to: s })) }] : [];
};

/** The stretches a write-up may have averaged: before and after the moment that is marked, the ranges it names, the first and the last of so many, or the whole of each line. */
function stretchesOf(p: AskedPlan, n: Numbers, text: string): Way[] {
  const at = n.at!,
    rows = n.names.map((_, r) => {
      const l = [...new Set(at.v.filter((v, i): v is number => v !== null && n.row[i] === r && n.v[i] !== null))].sort((a, b) => a - b);
      return { r, l };
    }),
    every = [...new Set(rows.flatMap((q) => q.l))].sort((a, b) => a - b),
    out: Part[][] = [],
    /** The part of each line between two places, both of them in it, moved in to its own readings. */
    cut = (from: number, to: number): Part[] =>
      rows.flatMap(({ r, l }) => {
        const own = l.filter((v) => v >= from - 1e-9 && v <= to + 1e-9);
        return own.length > 1 ? [{ row: r, from: own[0]!, to: own.at(-1)! }] : [];
      });
  if (every.length < 4) return [];
  const [lo, hi] = [every[0]!, every.at(-1)!],
    whole = cut(lo, hi);
  if (whole.length) out.push(whole);

  // Before and after the moment on the picture: its own reading belongs to one of the two, and the numbers say to which.
  const L = p.limit.on === "across" ? placeOf(n, p.limit.low || p.limit.high) : null;
  if (L !== null && L > lo && L < hi)
    for (const after of [true, false])
      out.push([...cut(lo, after ? every.filter((v) => v < L - 1e-9).at(-1)! : L), ...cut(after ? L : (every.find((v) => v > L + 1e-9) ?? hi), hi)]);

  // "In weeks 1 to 4", "from 2001 to 2010".
  const ranges = [...text.matchAll(/(\p{L}+)\s+(\d{1,4})\s*(?:to|and|[-\u2013])\s*(\d{1,4})(?![\d.,]*\d)/giu)].flatMap((m) => {
    const [a, b] = [Number(m[2]), Number(m[3])];
    if (!(a < b) || a < lo - 1e-9 || b > hi + 1e-9 || at.steps || at.date) return [];
    return akin(m[1]!, `${p.acrossName} ${n.called?.at ?? ""}`) || (a > 1400 && b < 2200 && lo > 1400) ? [[a, b] as const] : [];
  });
  if (ranges.length > 1) out.push(ranges.slice(0, 6).flatMap(([a, b]) => cut(a, b)));
  // "I compared group averages over periods 6 to 10": one stretch, the same for every line.
  if (rows.length > 1) for (const [a, b] of ranges.slice(0, 6)) out.push(cut(a, b));

  // "The average of the 500 Hz and 1 kHz medians", "between 10 and 30 km": the same stretch of every line, by the unit of the scale.
  const foot = footOf(p, n);
  if (foot && !at.steps && !at.date) {
    const w = written(text),
      zones: Part[][] = [],
      into = (q: Written, unit?: string) => (unit ? (unitFactor(unit, foot) ?? NaN) * q.v : NaN);
    for (const [k, b] of w.entries()) {
      const a = w[k - 1];
      if (!a || !b.unit || !/^\s*(?:to|and|[-\u2013])\s*$/i.test(text.slice(a.end, b.at))) continue;
      const [from, to] = [into(a, a.unit ?? b.unit), into(b, b.unit)];
      if (from < to && from >= lo - 1e-9 && to <= hi + 1e-9 && out.length < 24) {
        const zone = cut(from, to);
        out.push(zone);
        // "2.5 from 46 to 78 cm, and 16.3 between 18 and 42 cm": the zones of one core, together. None over another, and the whole core is none.
        if (
          zone.length &&
          (from > lo + 1e-9 || to < hi - 1e-9) &&
          zones.length < 6 &&
          !zones.some((z) => z.some((q) => zone.some((o) => q.row === o.row && q.from < o.to && o.from < q.to)))
        )
          zones.push(zone);
      }
    }
    if (zones.length > 1) out.push(zones.flat());
  }

  // "The first 20 minutes and the last 20", "the last three readings".
  const ends = [...text.matchAll(/\b(first|last|final|opening)\s+(\d{1,3}|\p{L}+)(?:[\s-](\p{L}+))?/giu)].flatMap((m) => {
      const many = /^\d/.test(m[2]!) ? Number(m[2]) : wordNumber(m[2]!.toLowerCase());
      return many && many > 1 ? [{ last: /^(?:last|final)$/i.test(m[1]!), many, word: m[3] ?? "" }] : [];
    }),
    // A ride's first twenty minutes may begin after a ten-minute warm-up.
    spans = [...text.matchAll(/\b(\d{1,3}|\p{L}+)[\s-]+(minutes?|mins?|hours?|days?|weeks?|months?|years?|seconds?)\b/giu)].flatMap((m) => {
      const v = /^\d/.test(m[1]!) ? Number(m[1]) : wordNumber(m[1]!.toLowerCase());
      return v ? [{ v, word: m[2]! }] : [];
    }),
    axis = `${p.acrossName} ${n.called?.at ?? ""}`,
    lengthOf = (many: number, word: string): number | null => {
      if (at.steps) return null;
      const by = axisFactor(word, axis);
      return by === null ? null : many * by;
    };
  const windows = ends.slice(0, 8).map(({ last, many, word }) => {
    if (!word || /^(?:readings?|points?|measurements?|values?|samples?|epochs?|observations?|trials?)$/i.test(word) || at.steps)
      return [
        rows.flatMap(({ r, l }) => (l.length > many ? [{ row: r, from: last ? l.at(-many)! : l[0]!, to: last ? l.at(-1)! : l[many - 1]! }] : [])),
      ];
    const long = lengthOf(many, word);
    if (long === null || long >= hi - lo) return [];
    if (last) return [cut(hi - long, hi)];
    const starts = [0, ...new Set(spans.map((q) => lengthOf(q.v, q.word)).filter((v): v is number => !!v && v < (hi - lo) / 3))].slice(0, 5);
    return starts.map((s) => cut(lo + s, lo + s + long));
  });
  const firsts = windows.flatMap((w, i) => (ends[i]!.last ? [] : w)),
    lasts = windows.flatMap((w, i) => (ends[i]!.last ? w : []));
  for (const l of lasts) {
    if (l.length > 1) out.push(l);
    for (const f of firsts) out.push([...f, ...l]);
  }
  const both = n.how ? [false, true] : [false];
  // Of several lines never one alone; where there is only one line, its stretch stands by itself.
  return out.filter((w) => w.length > 1 || (w.length === 1 && rows.length === 1)).flatMap((parts) => both.map((marks) => ({ parts, marks })));
}
/** The unit of the scale along the bottom, "Hz" of "Octave band (Hz)". */
const footOf = (p: AskedPlan, n: Numbers): string | undefined => measured(p.acrossName).unit ?? measured(n.called?.at ?? "").unit;
/** Where along the bottom a place is that the plan names. */
function placeOf(n: Numbers, said: string): number | null {
  const at = n.at!,
    t = squash(said);
  if (!t) return null;
  if (at.steps) {
    const k = at.steps.findIndex((s) => s.toLowerCase() === t.toLowerCase());
    return k < 0 ? null : k;
  }
  if (at.date) return parseDay(t)?.d ?? null;
  return written(t)[0]?.v ?? null;
}
/** How many of the axis's own units a minute, a week or a year is: 60 of "Time, seconds", 1 of "Week of the study". */
function axisFactor(word: string, axis: string): number | null {
  const one = word.toLowerCase().replace(/s$/, ""),
    short: Record<string, string> = { minute: "min", min: "min", second: "s", hour: "h", day: "d" };
  if (akin(one, axis)) return 1;
  for (const [name, u] of Object.entries(short))
    if (akin(name, axis) || new RegExp(`[(,]\\s*${u}\\s*(?:\\)|$)`, "i").test(axis)) {
      const by = short[one] ? unitFactor(short[one], u) : null;
      if (by !== null) return by;
    }
  return null;
}
