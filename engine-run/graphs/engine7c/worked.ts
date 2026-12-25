import { isGap, plainName, rankLink, round, squash, fitLine, stats } from "./num";
import { meaningOf } from "./book";
import { has, type Col, type Table } from "./table";
import { SCALES } from "./cuts";
import { wordNumber } from "./written";
import { cutsIn, type Said, type Sentence } from "./text";
import { whenOf } from "./when";

/**
 * A column nobody typed, worked out the way the write-up says it was: "yield is grain divided by area", "unsold loaves as
 * a share of those baked", eight answers added up with two of them turned round. It is taken only when it gives back the write-up's own numbers
 * (its averages, its medians, its correlation, to the places printed), so a sum misread here can't reach a picture.
 */
export type Worked = {
  /** The sum in the file's own names: "grain divided by area". */
  sum: string;
  /** What each row's own sum is, for a press: "12 of 140". */
  each: string[];
  /** Which average the write-up uses for it, by its own numbers. */
  centre: "mean" | "median";
  /** What its matches were along: a group, an ordered step, or another measure it goes with. Best first. */
  by: { col: string; as: "group" | "step" | "link" }[];
  /** How many of the write-up's own numbers it gives back. */
  hits: number;
  /** A running share of the whole, down the rows from the most: where the write-up cuts it, each class with the share it ends at and how many it holds. */
  runs?: { cuts: [name: string, from: number, count: number][]; row: string; of: string };
};

const MOST = { rows: 20_000, cols: 40, tries: 60, ms: 250, kept: 3 };
const SMALL =
  /^(?:the|a|an|of|per|in|and|for|by|to|no|on|at|as|its|their|my|each|every|mean|average|median|number|total|value|reading|score|kg|g|mg|mm|cm|m|km|ml|l|s|min|mins|pct|percent|count|amount)$/;
const stem = (w: string): string => {
  const q = w.toLowerCase();
  return q.length > 4
    ? q
        .replace(/(?:ies|y)$/, "i")
        .replace(/(?:ings?|ions?|ants?|ates?|ated|ed|es|s)$/, "")
        .slice(0, 9)
    : q.replace(/s$/, "");
};
const wordsOf = (s: string): string[] =>
  plainName(s)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9%£]+/)
    .filter(Boolean);
/** The words a column is known by: its small ones only where it has no other. "total_kg" is known by "total". */
const known = (c: Col): string[] => [...new Set(names(c).flat())];
/** One list for each of its names, since a sentence uses one of them and not both: "DAP", or "dose area product". */
const names = (c: Col): string[][] =>
  [c.alias, c.say, c.name]
    .filter((s): s is string => !!s)
    .map((s) => {
      const all = [...new Set(s === c.alias ? [s.toLowerCase()] : wordsOf(s))],
        own = all.filter((w) => !SMALL.test(w));
      return (own.length ? own : all.filter((w) => w.length > 2)).map(stem);
    })
    .filter((l) => l.length);
const measured = (t: Table): Col[] =>
  t.cols.filter((c) => !!c.num && !c.errorOf && (c.type === "number" || c.type === "group" || c.type === "order"));

/* ---------------- the sentence that says how ---------------- */

/** Which column a few words name: the one with most of its words there, and no other as good. `end`: the words nearest that end count. */
function spokenOf(cols: Col[], text: string, last: boolean): Col | null {
  const w = text
      .toLowerCase()
      .split(/[^a-z0-9%£]+/)
      .filter(Boolean)
      .map(stem),
    of = cols
      .map(
        (c) =>
          names(c)
            .map((k) => {
              const at = k.map((q) => (last ? w.lastIndexOf(q) : w.indexOf(q))).filter((i) => i >= 0);
              return { c, n: at.length / (k.length || 1), at: at.length ? (last ? Math.max(...at) : -Math.min(...at)) : -99, k: at.length };
            })
            .sort((a, b) => b.n - a.n || b.k - a.k)[0] ?? { c, n: 0, at: -99, k: 0 },
      )
      .filter((q) => q.k > 0 && q.n >= 0.5);
  of.sort((a, b) => b.n - a.n || b.k - a.k || b.at - a.at);
  return !of.length || (of[1] && of[1].n === of[0]!.n && of[1].k === of[0]!.k && of[1].at === of[0]!.at) ? null : of[0]!.c;
}
type Sum = {
  name: string;
  a: Col;
  b: Col;
  /** The power the first is raised to. */ power: number;
  share: boolean;
  per?: number;
  how: "over" | "share" | "change";
  said: Sentence;
};
const OVER = /\s(?:divided by|over|÷)\s|\s?÷\s?|\s(?:as|is) (?:a|the) (share|percentage|proportion|fraction|per ?cent|%) of\s|\s(per)\s/gi;
const NAMED =
  /(?:^|[.;,:]\s*|\b(?:i|we)\s+(?:then |also |first )?(?:worked out|calculated|computed|defined|expressed|measured|took|used|recorded|treated|counted)\s+|\band\s+)(?:the |a |an |my |our |each \w+'s )?([a-z][a-z0-9 %'-]{2,40}?)(?:\s*\(([A-Za-z]{2,8})\))?\s+(?:as|is|was|are|were|means|meant|=|equals|is defined as|was defined as|was calculated as|is calculated as|was taken as)\s+(?:the |a |an |total )?$/i;
const clean = (s: string): string =>
  squash(s)
    .replace(
      /^(?:(?:so|then|also|here|and) )?(?:(?:i|we|they|you) (?:then |also |first )?(?:worked out|calculated|computed|defined|expressed|measured|took|used|recorded|treated|counted|found|got) )?(?:(?:the|a|an|my|our|its|each \S+'s) )?/i,
      "",
    )
    .trim();
const cap = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** "The width:length ratio", "the ratio of width to length". */
function ratios(all: Sentence[], cols: Col[]): Sum[] {
  const out: Sum[] = [];
  for (const s of all)
    for (const re of [
      /\b([a-z]+(?: [a-z]+)?)\s?(?::|\/|-to-|\sto\s)\s?([a-z]+(?: [a-z]+)?)\s+ratios?\b/gi,
      /\bratios? (?:of|between) ([a-z ]{3,40}?) (?:to|and) ([a-z ]{3,30})/gi,
    ])
      for (const m of s.text.matchAll(re)) {
        const a = spokenOf(cols, m[1]!, true),
          b = spokenOf(cols, m[2]!, false);
        if (a && b && a !== b)
          out.push({
            name: `${cap(plainName(a.say ?? a.name).toLowerCase())} to ${plainName(b.say ?? b.name).toLowerCase()} ratio`,
            a,
            b,
            power: 1,
            share: false,
            how: "over",
            said: s,
          });
      }
  return out;
}
function sumsSaid(all: Sentence[], cols: Col[]): Sum[] {
  const out: Sum[] = [];
  for (const s of all) {
    if (s.under === "table") continue;
    for (const m of s.text.matchAll(OVER)) {
      const before = s.text
          .slice(0, m.index)
          .split(/[.;:]\s/)
          .pop()!,
        after = s.text.slice(m.index + m[0].length).split(/[,.;:()]/)[0]!,
        share = !!m[1],
        a = spokenOf(cols, before.split(/\s+/).slice(-6).join(" "), true),
        many = /^\s*(?:a |each |every )?([\d,]+)\s/.exec(after),
        b = spokenOf(cols, after.split(/\s+/).slice(0, 6).join(" "), false);
      if (!a || !b || a === b) continue;
      const power = /\bsquared?\b|²/i.test(before.split(/\s+/).slice(-3).join(" ")) ? 2 : 1,
        first = known(a)[0]!,
        words = before.split(/(?<=\s)/),
        cutAt = (() => {
          let at = before.length;
          for (let k = words.length - 1; k >= Math.max(0, words.length - 6); k--)
            if (known(a).includes(stem(words[k]!.replace(/[^\w%£]/g, "")))) at = before.length - words.slice(k).join("").length;
          return at;
        })(),
        named = NAMED.exec(before.slice(0, cutAt).replace(/\s+$/, " ")),
        own = named?.[1] ? clean(named[1]) : "";
      void first;
      out.push({
        name: own && !/^(?:it|this|that|these|those|which|i|we|they)$/i.test(own) ? cap(own) : "",
        a,
        b,
        power,
        share,
        ...(many ? { per: Number(many[1]!.replace(/,/g, "")) } : {}),
        how: share ? "share" : "over",
        said: s,
      });
    }
  }
  return out;
}

/* ---------------- sums everybody in a subject knows by one name ---------------- */

type Recipe1 = {
  name: RegExp;
  called: string;
  parts: RegExp[];
  sum: (v: number[]) => number;
  said: (n: string[]) => string;
  each: (v: string[]) => string;
};
const KNOWN: Recipe1[] = [
  {
    name: /\bcontrast[- ]to[- ]noise(?: ratio)?\b|\bCNRs?\b/,
    called: "Contrast-to-noise ratio",
    parts: [
      /\b(?:insert|signal|object|contrast|lesion|target|feature|foreground|detail)\b(?!.*\b(?:sd|noise|dev\w*)\b)/i,
      /\b(?:background|bg|bkg)\b(?!.*\b(?:sd|noise|dev\w*)\b)/i,
      /\b(?:sd|noise|st\w* dev\w*)\b/i,
    ],
    sum: ([a, b, c]) => Math.abs(a! - b!) / c!,
    said: ([a, b, c]) => `${a} minus ${b}, over ${c}`,
    each: ([a, b, c]) => `(${a} − ${b}) over ${c}`,
  },
  {
    name: /\bsignal[- ]to[- ]noise(?: ratio)?\b|\bSNRs?\b/,
    called: "Signal-to-noise ratio",
    parts: [/\bsignal\b(?!.*\b(?:sd|noise)\b)/i, /\b(?:sd|noise|st\w* dev\w*)\b/i],
    sum: ([a, b]) => a! / b!,
    said: ([a, b]) => `${a} over ${b}`,
    each: ([a, b]) => `${a} over ${b}`,
  },
  {
    name: /\bbody[- ]mass index\b|\bBMI\b/,
    called: "Body mass index",
    parts: [/\b(?:weight|mass)\b/i, /\b(?:height|stature)\b/i],
    sum: ([a, b]) => a! / (b! > 3 ? b! / 100 : b!) ** 2,
    said: ([a, b]) => `${a} over ${b} squared`,
    each: ([a, b]) => `${a} over ${b} squared`,
  },
];

/* ---------------- a score added up from answers ---------------- */

type Run = {
  stem: string;
  cols: Col[];
  no: number[];
  /** Statements written out, known by their words. */ told?: boolean;
  /** What its own part of a sentence calls the score. */ of?: string;
  ends?: [number, number];
};
/** "I feel I belong here", "Strongly agree": statements written out, one after another, answered on one scale in words or in numbers. */
function statementsOf(t: Table): Run[] {
  const out: Run[] = [];
  let run: Col[] = [];
  const low1 = (s: string) =>
      s
        .toLowerCase()
        .replace(/\u2019/g, "'")
        .trim(),
    said = (c: Col): boolean => squash(c.say ?? c.name).split(" ").length >= 3,
    counted = (c: Col): boolean =>
      !!c.num &&
      !c.made &&
      !c.errorOf &&
      !c.unit &&
      c.dp === 0 &&
      c.type !== "date" &&
      Array.from(c.num).every((v) => Number.isNaN(v) || (v >= 0 && v <= 10)),
    scaleFor = (cs: Col[]) =>
      SCALES.slice(0).find(
        (q) =>
          q.length < 40 &&
          cs.every((c) => c.levels!.every((l) => q.includes(low1(l)))) &&
          /agree|often|good|happy|satisfied|likely|all/.test(q.join(" ")),
      ),
    worded = (c: Col): boolean => !c.num && !c.made && !!c.levels && c.levels.length >= 2 && c.levels.length <= 7 && !!scaleFor([c]),
    shut = () => {
      if (run.length >= 3 && run.length <= 40) {
        const no = run.map((_, k) => k + 1);
        if (run.every(counted)) out.push({ stem: "", cols: run, no, told: true });
        else {
          const q = scaleFor(run)!,
            all = [...new Set(run.flatMap((c) => c.levels!.map(low1)))].sort((a, b) => q.indexOf(a) - q.indexOf(b)),
            five = q.includes("strongly agree") && all.length === 4 && all.some((l) => /^(?:neither|neutral|unsure|not sure|don't know)/.test(l));
          // Nobody ticked one end of five: it still counts.
          const from = five && !all.includes("strongly disagree") ? 2 : 1;
          if (all.length >= 3)
            out.push({
              stem: "",
              no,
              told: true,
              cols: run.map((c) => {
                const num = Float64Array.from({ length: t.n }, (_, i) => {
                  const k = all.indexOf(low1(c.raw[i] ?? ""));
                  return k < 0 ? NaN : k + from;
                });
                return { ...c, type: "number", num, dp: 0, gaps: num.filter((v) => Number.isNaN(v)).length } as Col;
              }),
              ...(from === 2 || (five && !all.includes("strongly agree")) ? { ends: [1, 5] as [number, number] } : {}),
            });
        }
      }
      run = [];
    };
  for (const c of t.cols) {
    const ok = said(c) && (counted(c) || worded(c));
    if (!ok || (run.length && (counted(run[0]!) !== counted(c) || (!counted(c) && !scaleFor([...run, c]))))) shut();
    if (ok) run.push(c);
  }
  shut();
  return out;
}
/** "Q_1 … Q_6": answers on one short scale, numbered under one name. */
function runsOf(t: Table): Run[] {
  const by = new Map<string, Run>();
  for (const c of t.cols) {
    if (!c.num || c.made || c.errorOf || c.dp > 0 || c.type === "date") continue;
    const m = /^(.*?[A-Za-z])[\s_.#-]*(\d{1,2})[a-z]?(?:\b|_)(.*)$/.exec(c.name.trim());
    if (!m) continue;
    const k = m[1]!.toLowerCase().replace(/[\s_.-]+$/, ""),
      r = by.get(k) ?? { stem: m[1]!, cols: [], no: [] };
    r.cols.push(c);
    r.no.push(Number(m[2]));
    by.set(k, r);
  }
  return [...by.values(), ...statementsOf(t)]
    .filter((r) => r.cols.length >= 3 && r.cols.length <= 40 && new Set(r.no).size === r.no.length)
    .filter((r) => {
      const v = r.cols.map((c) => stats(Array.from(c.num!).filter((x) => !Number.isNaN(x))));
      const lo = Math.min(...v.map((q) => q?.min ?? 0)),
        hi = Math.max(...v.map((q) => q?.max ?? 99));
      return lo >= 0 && hi - lo >= 1 && hi - lo <= 10;
    });
}
const TURNED =
  /\brevers\w*|\b(?:worded|phrased|scored|run|ran|written|put) the (?:other|opposite) way\b|\bother way (?:round|around)\b|\bturned round\b|\bnegatively[- ](?:worded|phrased|keyed)\b|\bflipped\b/i;
const NUMS = /\b(?:items?|questions?|statements?|q|numbers?|nos?\.?)\s*((?:\d{1,2})(?:\s*(?:,|and|&|,\s*and)\s*\d{1,2})*)/gi;
/** "I reversed the statement about feeling left out": the statements with a word of that clause that no other one has. */
function turnedByWords(r: Run, s: string): number[] {
  const at = TURNED.exec(s)!,
    before = s
      .slice(0, at.index)
      .split(/[,;:]|\band\b/)
      .pop()!,
    after = s.slice(at.index + at[0].length).split(/[,;:.]|\b(?:and|then|before|so) (?:then |I |we )*(?:averag|add|summ|took|made|work)/i)[0]!,
    words = (q: string) =>
      new Set(
        wordsOf(q)
          .filter(
            (w) =>
              w.length > 3 &&
              !SMALL.test(w) &&
              !/^(?:statements?|questions?|items?|answers?|scores?|feel|feeling|about|with|that|this|have|from|were|which|other|round|others)$/.test(
                w,
              ),
          )
          .map(stem),
      ),
    own = r.cols.map((c) => words(c.say ?? c.name)),
    hit = (part: string): number[] => {
      const p = words(part);
      return r.no.filter((_, k) => [...own[k]!].some((w) => p.has(w) && !own.some((o, j) => j !== k && o.has(w))));
    };
  const a = hit(after);
  return a.length ? a : hit(before);
}
const COUNTS = "two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}",
  PART = new RegExp(
    `\\b(first|next|other|last|final|remaining) (${COUNTS})\\b(?! (?:people|weeks?|days?|years?))|\\b(?:items?|questions?|statements?) (\\d{1,2}) ?(?:to|-|\u2013|through) ?(\\d{1,2})\\b`,
    "gi",
  );
const answerer = (n: number, text: string): string => {
  const w = new RegExp(
    `\\b${n} (?:[\\w-]+ ){0,3}?(students|pupils|children|patients|volunteers|participants|players|teachers|nurses|parents|customers|visitors|colleagues)\\b`,
    "i",
  ).exec(text)?.[1]!;
  return !w ? "" : w.toLowerCase() === "children" ? "child" : w.toLowerCase().slice(0, -1);
};
/** "The first three make a confidence score and the last three a worry score": two scores from one run of answers. */
function partsOf(r: Run, prose: Sentence[]): Run[] {
  const n = r.cols.length,
    out: Run[] = [];
  if (n < 5) return [r];
  for (const s of prose) {
    const at = [...s.text.matchAll(PART)];
    let from = 0;
    at.forEach((m, k) => {
      const many = m[2] ? (wordNumber(m[2]) ?? 0) : 0,
        a = m[3] ? r.no.indexOf(Number(m[3])) : /first/i.test(m[1]!) ? 0 : /next/i.test(m[1]!) ? from : n - many,
        b = m[4] ? r.no.indexOf(Number(m[4])) : a + many - 1;
      if (a < 0 || b >= n || b - a < 1 || b - a + 1 >= n) return;
      from = b + 1;
      out.push({ ...r, cols: r.cols.slice(a, b + 1), no: r.no.slice(a, b + 1), of: s.text.slice(m.index, at[k + 1]?.index ?? s.text.length) });
    });
  }
  return [...out.slice(0, 6), r];
}
/** The items the write-up, or their own headings, say were turned round. */
function turnedIn(r: Run, all: Sentence[], over: string): number[] {
  const own = r.cols.flatMap((c, k) =>
      /\brevers\w*|\(R\)|\bR$/.test(`${c.name} ${c.say ?? ""} ${c.short}`) || new RegExp(`${r.no[k]}\\b[^|]{0,120}\\[revers`, "i").test(over)
        ? [r.no[k]!]
        : [],
    ),
    out = new Set(own);
  for (const s of all)
    if (TURNED.test(s.text))
      if (r.told) for (const q of turnedByWords(r, s.text)) out.add(q);
      else for (const m of s.text.matchAll(NUMS)) for (const q of m[1]!.match(/\d+/g) ?? []) if (r.no.includes(Number(q))) out.add(Number(q));
  return [...out].sort((a, b) => a - b);
}
const ends = (r: Run, all: Sentence[]): [number, number] => {
  if (r.ends) return r.ends;
  const v = r.cols.flatMap((c) => Array.from(c.num!).filter((x) => !Number.isNaN(x))),
    lo = v.reduce((a, b) => Math.min(a, b), Infinity),
    hi = v.reduce((a, b) => Math.max(a, b), -Infinity);
  for (const s of all)
    for (const m of s.text.matchAll(/\b(\d) ?(?:to|-|–)\s?(\d{1,2})\b/g)) {
      const a = Number(m[1]),
        b = Number(m[2]);
      if (a <= lo && b >= hi && b - a <= 10 && lo - a <= 1 && b - hi <= 2 && b > a) return [a, b];
    }
  return [lo, hi];
};

/* ---------------- held against the write-up's own numbers ---------------- */

type Slice = {
  rows: number[];
  name: string;
  col?: Col;
  /** The other column of a crossed set. */ with?: Col;
  /** The column a stretch runs along. */ along?: Col;
  as: "all" | "group" | "step" | "stretch";
  /** Whether a sentence speaks of these rows. */ in: (s: Sentence) => boolean;
};
/** The words of a level's meaning that tell it from another: "water bottle" and never "item". */
const tellWords = (q: string): string[] =>
  q
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(
      (w) =>
        w.length > 3 &&
        !SMALL.test(w) &&
        !/^(?:item|items|page|group|condition|version|high|with|only|that|this|from|were|than|more|they|their)$/.test(w),
    )
    .map(stem);
function slices(t: Table, all: Sentence[], not: Set<Col>, crossed = false): Slice[] {
  const rows = [...Array(t.n).keys()].filter((i) => t.keep[i]),
    out: Slice[] = [{ rows, name: "", as: "all", in: () => true }],
    groups: Slice[] = [];
  for (const c of t.cols) {
    if (c.made || not.has(c) || c.errorOf) continue;
    const lv =
      c.lv && c.levels && c.levels.length > 1 && c.levels.length <= 24
        ? c.levels.map((l, k) => [l, rows.filter((i) => c.lv![i] === k)] as const)
        : c.num && c.type !== "group" && t.n > 5
          ? (() => {
              const v = new Set<number>();
              for (const i of rows) {
                if (!Number.isNaN(c.num![i]!)) v.add(c.num![i]!);
                if (v.size > 16) return [];
              }
              return v.size > 1 && v.size <= t.n / 2
                ? [...v].sort((a, b) => a - b).map((x) => [String(x), rows.filter((i) => c.num![i] === x)] as const)
                : [];
            })()
          : [];
    const word = plainName(c.say ?? c.name)
      .toLowerCase()
      .split(" ")[0]!;
    const told = lv.map(([l]) => meaningOf(t, c.name, l) ?? ""),
      own = (k: number): string[] => tellWords(told[k]!).filter((w) => !told.some((q, j) => j !== k && tellWords(q).includes(w)));
    for (const [k, [l, r]] of lv.entries()) {
      if (!r.length) continue;
      // A code goes by what the codebook says it is: "the bottle" is 1.
      const w0 = own(k);
      if (w0.length && told.every(Boolean)) {
        groups.push({ rows: r, name: l, col: c, as: "group", in: (s) => tellWords(s.text).some((w) => w0.includes(w)) });
        continue;
      }
      const w = l.toLowerCase(),
        numbered = /^[-\d.]+$/.test(l),
        re = new RegExp(
          numbered
            ? `(?<![\\d.])${w.replace(/\./g, "\\.")}(?![\\d]|\\.\\d)`
            : `(?<![\\w])${w.replace(/[^\w ]/g, ".").slice(0, Math.max(4, w.length - 2))}`,
          "i",
        );
      groups.push({
        rows: r,
        name: l,
        col: c,
        as: numbered || c.ordered ? "step" : "group",
        in: (s) => re.test(s.text) && (!numbered || s.low.includes(word)),
      });
    }
  }
  out.push(...groups.slice(0, 80));
  // Two things changed at once, "25% off or money off, on a bottle or on headphones": each of the four sets has an average of its own.
  const by = [...new Set(groups.filter((g) => g.as === "group").map((g) => g.col!))]
    .map((c) => groups.filter((g) => g.col === c))
    .filter((l) => l.length < 5);
  if (crossed)
    for (const [i, a] of by.entries())
      for (const b of by.slice(i + 1, i + 6))
        for (const p of a)
          for (const q of b) {
            const set = new Set(q.rows),
              r = p.rows.filter((k) => set.has(k));
            if (r.length > 1 && out.length < 200)
              out.push({ rows: r, name: `${p.name}, ${q.name}`, col: p.col, with: q.col, as: "group", in: (s) => p.in(s) && q.in(s) });
          }
  for (const c of cutsIn(all, null)
    .filter((q) => q.to !== undefined && q.kind === "count")
    .slice(0, 8)) {
    const x = t.cols.find((q) => q.num && !q.made && q.type !== "date" && !not.has(q) && plainName(q.name).toLowerCase().split(" ").includes(c.word));
    if (!x) continue;
    const inside = (i: number) => x.num![i]! >= c.from && x.num![i]! <= c.to!,
      re = new RegExp(`\\b${c.from}\\b.{0,8}\\b${c.to}\\b`);
    for (const g of [out[0]!, ...groups.filter((q) => q.as === "group").slice(0, 12)]) {
      const r = g.rows.filter(inside);
      if (r.length && r.length < g.rows.length) out.push({ rows: r, name: g.name, col: g.col, along: x, as: "stretch", in: (s) => re.test(s.text) });
    }
  }
  return out;
}
type Try = {
  name: string;
  sum: string;
  v: Float64Array;
  /** For a share taken of the lot: the sums over the rows. */ top?: Float64Array;
  under?: Float64Array;
  from: Col[];
  unit?: string;
  share?: boolean;
  each: string[];
  /** The words that would name it in a sentence. */ says: RegExp | null;
  weight: number;
};
/** Of the write-up's numbers, those this column gives back. */
function held(t: Table, q: Try, cut: Slice[], all: Sentence[], said: Said[]): (Worked & { score: number }) | null {
  const nums = said.filter(
      (s) =>
        s.role !== "place" &&
        s.figs >= 2 &&
        !(s.unit && !q.share && /^(?:%|points?)$/.test(s.unit)) &&
        !(q.share && s.unit && !/^(?:%|points?)$/.test(s.unit)),
    ),
    used = new Map<Said, number>(),
    by = new Map<string, { col: string; as: "group" | "step" | "link"; n: number }>(),
    way = { mean: 0, median: 0 };
  const near = (s: Sentence) => {
      const i = all.indexOf(s);
      return i > 0 && all[i - 1]!.under === s.under ? [s, all[i - 1]!] : [s];
    },
    speaks = (s: Said) => !q.says || s.where.some((w) => near(w).some((z) => q.says!.test(z.text)));
  const meet = (v: number, on: (s: Said) => boolean, weight: number): Said | null => {
    if (!Number.isFinite(v)) return null;
    for (const s of nums)
      if (Math.abs(round(v, s.dp) - s.value) < 1e-9 && on(s)) {
        const w = weight * (s.figs >= 3 ? 1 : 0.7);
        if ((used.get(s) ?? 0) < w) used.set(s, w);
        return s;
      }
    return null;
  };
  for (const c of cut) {
    const r = c.rows.filter((i) => !Number.isNaN(q.v[i]!));
    if (r.length < 2) continue;
    const z = stats(r.map((i) => q.v[i]!));
    if (!z) continue;
    const inIt = (s: Said) => s.where.some(c.in) && (c.as !== "all" || speaks(s)),
      whole = q.top && q.under ? (r.reduce((a, i) => a + q.top![i]!, 0) / r.reduce((a, i) => a + q.under![i]!, 0)) * (q.share ? 100 : 1) : NaN;
    const a = meet(z.mean, inIt, 1),
      b = z.median === z.mean ? null : meet(z.median, inIt, 1),
      d = a || b ? null : meet(whole, inIt, 1);
    if (a) way.mean += r.length > 1 ? 1 : 0;
    if (b) way.median += 1;
    if (d) way.mean += 0.5;
    if (c.as === "all") {
      meet(z.min, inIt, 0.8);
      meet(z.max, inIt, 0.8);
    }
    if ((a || b || d) && c.col)
      for (const k of [c.col.name, ...(c.with ? [c.with.name] : [])]) {
        const had = by.get(k) ?? { col: k, as: c.as === "step" ? ("step" as const) : ("group" as const), n: 0 };
        had.n++;
        by.set(k, had);
      }
    if ((a || b || d) && c.along) {
      const k = c.along.name,
        had = by.get(k) ?? { col: k, as: "step" as const, n: 0 };
      had.n++;
      by.set(k, had);
    }
  }
  const LINK = /\bcorrelat\w*|\br\s?=|\brho\b|\bspearman\b|\bpearson\b/i,
    SLOPE = /\b(?:slope|gradient|every|each|per|extra|fitted|line)\b/i;
  for (const x of t.cols) {
    if (!x.num || x.made || q.from.includes(x) || x.type === "date" || x.errorOf) continue;
    const r = [...Array(t.n).keys()].filter((i) => t.keep[i] && !Number.isNaN(q.v[i]!) && has(x, i));
    if (r.length < 5 || r.length > 5000) continue;
    const X = r.map((i) => x.num![i]!),
      Y = r.map((i) => q.v[i]!),
      l = fitLine(X, Y);
    if (!l || !Number.isFinite(l.r)) continue;
    const names = known(x),
      ofX = (s: Said) =>
        s.where.some((w) =>
          near(w).some((z) =>
            z.text
              .toLowerCase()
              .split(/[^a-z0-9%]+/)
              .map(stem)
              .some((p) => names.includes(p)),
          ),
        ),
      on = (re: RegExp) => (s: Said) => s.where.some((w) => re.test(w.text)) && ofX(s);
    /* Somebody with one of the two answers missing is in neither, so the average is of those who have both. */ if (r.length < cut[0]!.rows.length) {
      const z = stats(Y)!;
      if (meet(z.mean, speaks, 1)) way.mean++;
      else if (meet(z.median, speaks, 1)) way.median++;
    }
    const h = [
      meet(l.r, on(LINK), 1.2),
      meet(-l.r, (s) => s.dp > 1 && on(LINK)(s), 1),
      meet(rankLink(X, Y), on(LINK), 1),
      ...[1, 10, 100].map((k) => meet(Math.abs(l.slope) * k, on(SLOPE), 0.8)),
    ].filter(Boolean);
    if (h.length) by.set(x.name, { col: x.name, as: "link", n: h.length * 2 });
  }
  const score = [...used.values()].reduce((a, b) => a + b, 0);
  if (used.size < 2 && !(used.size === 1 && score >= 1 && q.weight >= 1 && [...used.keys()][0]!.figs >= 3)) return null;
  return {
    sum: q.sum,
    each: q.each,
    centre: way.median > way.mean ? "median" : "mean",
    by: [...by.values()]
      .sort((a, b) => b.n - a.n)
      .slice(0, 4)
      .map(({ col, as }) => ({ col, as })),
    hits: used.size,
    score,
  };
}

/* ---------------- all of it ---------------- */

const free = (t: Table, want: string): string => {
  let n = squash(want.replace(/[<>=!]/g, " "))
    .slice(0, 40)
    .trim();
  for (let k = 2; t.cols.some((c) => c.name.toLowerCase() === n.toLowerCase()); k++) n = `${n.slice(0, 36)} ${k}`;
  return n;
};
const low = (c: Col): string => {
  const n = plainName(c.say ?? c.name);
  return /^[A-Z][a-z]/.test(n) ? n[0]!.toLowerCase() + n.slice(1) : n;
};
const shown = (c: Col, i: number): string => {
  const r = c.raw[i]?.trim(),
    v = r && !isGap(r) ? r : String(Number(c.num![i]!.toPrecision(4)));
  return c.unit && !v.includes(c.unit) ? `${v} ${c.unit}` : v;
};
const placesOf = (v: Float64Array): number => {
  const z = stats(Array.from(v).filter((x) => !Number.isNaN(x)));
  if (!z) return 1;
  const wide = z.q3 - z.q1 || Math.abs(z.median) || 1;
  return Math.min(6, Math.max(0, 1 - Math.floor(Math.log10(wide))));
};

/** Adds to a table the columns its write-up worked out of the others. Each says how in `made`, and holds every row's own sum. */
export function worked(t: Table, all: Sentence[], said: Said[]): void {
  if (t.n < 3 || t.n > MOST.rows || t.cols.length > MOST.cols || (t.from.kind === "doc-table" && t.n < 6)) return;
  const cut0 = Date.now(),
    prose = all.filter((s) => s.under !== "table"),
    text = prose.map((s) => s.text).join(" ");
  let kept = 0;
  const late = () => kept >= MOST.kept || Date.now() - cut0 > MOST.ms,
    tried = new Set<string>();
  const add = (q: Try, h: Worked): Col => {
    const name = free(t, q.name),
      num = Float64Array.from(q.v, (x) => (Number.isFinite(x) ? Number(x.toPrecision(12)) : NaN)),
      c: Col = {
        name,
        short: name,
        type: "number",
        ...(q.unit ? { unit: q.unit } : {}),
        dp: placesOf(num),
        raw: [],
        num,
        gaps: num.reduce((a, x) => a + (Number.isNaN(x) ? 1 : 0), 0),
        made: `${h.sum}, worked out for each ${t.rowName} as the write-up says`,
        work: { sum: h.sum, each: q.each, centre: h.centre, by: h.by, hits: h.hits },
      };
    t.cols.push(c);
    kept++;
    return c;
  };
  const best = (list: Try[], not: Col[], crossed = false): { q: Try; h: Worked & { score: number } } | null => {
    const cut = slices(t, prose, new Set(not), crossed);
    let out: { q: Try; h: Worked & { score: number } } | null = null;
    for (const q of list) {
      if (late()) break;
      const h = held(t, q, cut, all, said);
      if (h && (!out || h.score * q.weight > out.h.score * out.q.weight)) out = { q, h };
    }
    return out;
  };
  /* A sum known by one name comes first, since the write-up may go on to square it. */
  for (const k of KNOWN) {
    if (late() || !k.name.test(text)) continue;
    const cols = measured(t).filter((c) => !c.made);
    if (cols.some((c) => k.name.test(c.name))) continue;
    const parts: (Col | undefined)[] = [];
    for (const re of k.parts) parts.push(cols.find((c) => !parts.includes(c) && re.test(c.name.replace(/_/g, " "))));
    if (parts.some((c) => !c)) continue;
    const P = parts as Col[],
      v = Float64Array.from({ length: t.n }, (_, i) => {
        if (P.some((c) => !has(c, i))) return NaN;
        const x = k.sum(P.map((c) => c.num![i]!));
        return Number.isFinite(x) ? x : NaN;
      });
    const hit = best(
      [
        {
          name: k.called,
          sum: k.said(P.map(low)),
          v,
          from: P,
          each: Array.from({ length: t.n }, (_, i) => (Number.isNaN(v[i]!) ? "" : k.each(P.map((c) => shown(c, i))))),
          says: k.name,
          weight: 1,
        },
      ],
      P,
    );
    if (hit) {
      const c = add(hit.q, hit.h);
      c.alias = /\(([A-Z]{2,6})\)/.exec(text.slice(text.search(k.name)))?.[1];
    }
  }
  /* One column over another, by the sentence that says so. */
  for (let round1 = 0; round1 < 2 && !late(); round1++) {
    const cols = measured(t).filter((c) => !c.made || !!c.work),
      sums = [...sumsSaid(prose, cols), ...ratios(prose, cols)];
    let any = false;
    for (const s of sums) {
      if (late()) break;
      const key = `${s.a.name}|${s.b.name}|${s.power}`;
      if (tried.has(key) || tried.size > MOST.tries) continue;
      tried.add(key);
      if (parted(t, s.a, s.b, s.power)) continue;
      const make = (k: number): Float64Array =>
          Float64Array.from({ length: t.n }, (_, i) =>
            has(s.a, i) && has(s.b, i) && s.b.num![i]! > 0 ? (s.a.num![i]! ** s.power / s.b.num![i]!) * k : NaN,
          ),
        A = low(s.a),
        B = low(s.b),
        top = Float64Array.from({ length: t.n }, (_, i) => (has(s.a, i) && has(s.b, i) ? s.a.num![i]! : 0)),
        under = Float64Array.from({ length: t.n }, (_, i) => (has(s.a, i) && has(s.b, i) ? s.b.num![i]! : 0));
      const ones = sums.filter((q) => q.a === s.a && q.b === s.b && q.power === s.power),
        name = ones
          .map((q) => q.name)
          .filter(Boolean)
          .sort((a, b) => Number(/ ratio$/.test(a)) - Number(/ ratio$/.test(b)))[0],
        ratio = ones.find((q) => / ratio$/.test(q.name))?.name,
        per = ones.find((q) => q.per)?.per,
        inside =
          !s.b.unit === !s.a.unit &&
          s.a.unit === s.b.unit &&
          Array.from({ length: t.n }, (_, i) => i).every((i) => !t.keep[i] || !has(s.a, i) || !has(s.b, i) || s.a.num![i]! <= s.b.num![i]!);
      const says = new RegExp(
          [
            ...(name
              ? name
                  .split(/\s+/)
                  .filter((w) => w.length > 3 && !SMALL.test(w.toLowerCase()))
                  .slice(0, 2)
              : []),
            "ratio",
            ...known(s.a).filter((w) => w.length > 3),
          ]
            .map((w) => stem(w).replace(/[^\w]/g, "."))
            .join("|") || "ratio",
          "i",
        ),
        raised = s.power === 2 ? `${A} squared` : A,
        each = Array.from({ length: t.n }, (_, i) =>
          has(s.a, i) && has(s.b, i) ? `${shown(s.a, i)}${s.power === 2 ? " squared" : ""} over ${shown(s.b, i)}` : "",
        ),
        base = { from: [s.a, s.b], top, under, says },
        unit = s.power === 1 && !s.per && s.a.unit && s.b.unit && s.a.unit !== s.b.unit ? `${s.a.unit}/${s.b.unit}` : undefined;
      const list: Try[] = [
        {
          ...base,
          ...(s.power === 1 ? {} : { top: undefined, under: undefined }),
          name: name || ratio || `${cap(raised)} over ${B}`,
          sum: `${raised} divided by ${B}`,
          v: make(1),
          unit,
          each,
          weight: 1,
        },
      ];
      if (inside && s.power === 1)
        list.push({
          ...base,
          name: name || `${cap(A)}, % of ${B}`,
          sum: `${A} as a percentage of ${B}`,
          v: make(100),
          unit: "%",
          share: true,
          each: each.map((e) => e.replace(" over ", " of ")),
          weight: s.share ? 1.2 : 1,
        });
      if (per && per > 1 && s.power === 1)
        list.push({
          ...base,
          top: undefined,
          under: undefined,
          name: `${cap(A)} per ${per.toLocaleString("en-GB")} ${B}`,
          sum: `${A} for every ${per.toLocaleString("en-GB")} ${B}`,
          v: make(per),
          each,
          weight: 1.1,
        });
      const hit = best(list, [s.a, s.b]);
      if (hit) {
        const c = add(hit.q, hit.h);
        const code = new RegExp(`${hit.q.name.replace(/[^\w ]/g, ".")}\\s*\\(([A-Z][A-Za-z]{1,7})\\)`, "i").exec(text)?.[1];
        if (code) c.alias = code;
        any = true;
      }
    }
    if (!any) break;
  }
  if (!kept) {
    const list = changed(t, prose);
    if (list.length) {
      const hit = best(
        list,
        list.flatMap((q) => q.from),
      );
      if (hit) add(hit.q, hit.h);
    }
  }
  if (!kept) cutUp(t, prose, said);
  /* Answers added up. */
  if (!late())
    for (const r of runsOf(t).flatMap((q) => partsOf(q, prose))) {
      // A row of a questionnaire holds several answers, so it is somebody and no "answer".
      if (t.rowName === "answer" || (r.told && t.rowName === "row")) t.rowName = answerer(t.n, text) || (t.rowName === "row" ? "row" : "person");
      const flip = turnedIn(r, prose, (t.over ?? []).join(" | ")),
        [lo, hi] = ends(r, prose),
        n = r.cols.length,
        name = (r.of && scoreName(r, r.of)) || scoreName(r, text);
      if (!name || t.cols.some((c) => !c.made && plainName(c.name).toLowerCase() === name.toLowerCase())) continue;
      const holes = r.cols.some((c) => c.gaps > 0);
      /** `some`: somebody who skipped a question has the average of the ones they answered, over half of them at the least. */
      const add1 = (turn: number[], mean: boolean, some = false): Try => {
        const v = Float64Array.from({ length: t.n }, (_, i) => {
            let s = 0,
              m = 0;
            for (let k = 0; k < n; k++) {
              const c = r.cols[k]!;
              if (!has(c, i)) {
                if (some) continue;
                return NaN;
              }
              m++;
              s += turn.includes(r.no[k]!) ? lo + hi - c.num![i]! : c.num![i]!;
            }
            return m * 2 <= n ? NaN : mean ? s / m : some ? (s / m) * n : s;
          }),
          back = turn.length
            ? `, with ${turn.length > 1 ? "items" : "item"} ${turn.length > 1 ? `${turn.slice(0, -1).join(", ")} and ${turn.at(-1)}` : turn[0]} turned round`
            : "";
        return {
          name,
          sum: `the ${mean ? "average of" : "sum of"} ${n} answers${back}${some && holes ? ", or of those answered where one was skipped" : ""}`,
          v,
          from: r.cols,
          each: Array.from({ length: t.n }, (_, i) =>
            Number.isNaN(v[i]!)
              ? ""
              : r.cols.flatMap((c, k) => (has(c, i) ? [turn.includes(r.no[k]!) ? lo + hi - c.num![i]! : c.num![i]!] : [])).join(" + "),
          ),
          says: new RegExp(name.split(" ")[0]!.slice(0, 7).replace(/[^\w]/g, "."), "i"),
          weight: turn.length ? 1.05 : 1,
        };
      };
      const sus =
        n === 10 && /\b(?:system usability scale|SUS)\b/.test(text)
          ? [{ ...add1([2, 4, 6, 8, 10], false), name: "SUS score" }].map((q) => ({
              ...q,
              v: q.v.map((x) => (x - 10 * lo) * (100 / (10 * (hi - lo)))),
              sum: "ten answers added up by the System Usability Scale's own rule",
              weight: 1.2,
            }))
          : [];
      const list = [...sus, add1(flip, false), add1(flip, true), ...(flip.length ? [add1([], false), add1([], true)] : [])],
        // The way the write-up says it dealt with a skipped answer is tried first, and the other way only where the numbers say so.
        skipped = holes ? [add1(flip, true, true), add1(flip, false, true)] : [];
      // "Which left 127", and that many have a score only where somebody who skipped a question keeps one.
      const scored = (q: Try) => t.keep.reduce((n, k, i) => n + (k && !Number.isNaN(q.v[i]!) ? 1 : 0), 0),
        spoken = (k: number) => k > 9 && new RegExp(`(?<![\\d.,])(?:${k}|${k.toLocaleString("en-GB")})(?![\\d%]|[.,]\\d)`).test(text),
        kept = !!skipped[0] && !spoken(scored(list[0]!)) && spoken(scored(skipped[0]));
      const hit = best(kept || SKIP.test(text) ? [...skipped, ...list] : [...list, ...skipped], r.cols, true);
      if (hit) add(hit.q, hit.h);
      if (late()) break;
    }
}
const SKIP =
  /\b(?:average|mean) of the (?:other|others|rest|remaining|ones? (?:they|he|she) (?:did )?answer\w*|answered|items? (?:they )?answered)\b|\bskipp\w*[^.;]{0,80}\b(?:average|mean)\b|\b(?:available|answered) (?:items|answers|questions)\b/i;
const MOVED = "change|loss|gain|increase|decrease|reduction|drop|fall|rise|growth|saving|recovery",
  CHANGED = new RegExp(
    `\\b(?:percentage|per ?cent|%) ((?:[a-z]+ ){0,2}?)(${MOVED})\\b|\\b((?:[a-z]+ )?)(${MOVED})\\b[^.;]{0,50}?\\b(?:as|in|into) (?:a |the )?(?:percentages?|per ?cent|%)`,
    "i",
  ),
  SMALLER = /loss|decrease|reduction|drop|fall|saving/i;
/** "Initial height" and "final height": where a reading was started from, and where it got to. */
const endOf = (n: string): { kind: string; at: number } | null =>
  /^(?:initial|starting|start|original|opening)\b|\b(?:initial|at (?:the )?start)$/i.test(n)
    ? { kind: "Ends", at: 0 }
    : /^(?:final|ending|end|closing|finishing)\b|\b(?:final|at (?:the )?end)$/i.test(n)
      ? { kind: "Ends", at: 1 }
      : null;
/** "Percentage weight loss", worked out from the two readings of each row that stand before and after. */
function changed(t: Table, prose: Sentence[]): Try[] {
  const m = prose.map((s) => CHANGED.exec(s.text)).find(Boolean);
  if (!m) return [];
  const word = (m[2] ?? m[4])!.toLowerCase(),
    told = (m[1] ?? m[3] ?? "")
      .trim()
      .toLowerCase()
      .split(" ")
      .filter((w) => w.length > 2 && !SMALL.test(w) && !/^(?:this|that|and|with|was|were|then|from|any)$/.test(w))
      .join(" ");
  const cs = measured(t)
      .filter((c) => !c.made && c.type === "number")
      .map((c) => ({ c, w: endOf(plainName(c.name)) ?? whenOf(c.name) }))
      .filter((q) => !!q.w),
    out: Try[] = [];
  for (const a of cs)
    for (const b of cs) {
      if (a === b || a.w!.kind !== b.w!.kind || !(a.w!.at < b.w!.at) || (a.c.unit ?? "") !== (b.c.unit ?? "")) continue;
      const A = known(a.c),
        B = known(b.c),
        shared = wordsOf(a.c.name).filter((w) => B.includes(stem(w)) && A.includes(stem(w))),
        thing = told || shared.join(" ");
      if (!shared.length && !told) continue;
      const v = Float64Array.from({ length: t.n }, (_, i) =>
          has(a.c, i) && has(b.c, i) && a.c.num![i]! > 0 ? ((b.c.num![i]! - a.c.num![i]!) / a.c.num![i]!) * 100 * (SMALLER.test(word) ? -1 : 1) : NaN,
        ),
        rows = Array.from(v.keys()).filter((i) => t.keep[i] && !Number.isNaN(v[i]!));
      if (
        t.cols.some(
          (c) =>
            !!c.num &&
            !c.made &&
            c !== a.c &&
            c !== b.c &&
            rows.filter((i) => has(c, i) && Math.abs(Math.abs(c.num![i]!) - Math.abs(v[i]!)) <= Math.max(0.6 * 10 ** -c.dp, Math.abs(v[i]!) * 0.006))
              .length >=
              rows.length * 0.9,
        )
      )
        continue;
      out.push({
        name: cap(`${thing} ${word}`.trim()),
        sum: `the ${word} from ${low(a.c)} to ${low(b.c)}, as a percentage of ${low(a.c)}`,
        v,
        from: [a.c, b.c],
        unit: "%",
        share: true,
        each: Array.from({ length: t.n }, (_, i) => (Number.isNaN(v[i]!) ? "" : `from ${shown(a.c, i)} to ${shown(b.c, i)}`)),
        says: new RegExp(`${word.slice(0, 5)}|per ?cent|%`, "i"),
        weight: 1,
      });
    }
  return out;
}
const CLASSED =
  /\b(?:([Cc]lass|[Gg]roup|[Tt]ier|[Bb]and|[Cc]ategory|[Gg]rade)(?:es|s)?\s+)?(?!(?:[Cc]lass|[Gg]roup|[Tt]ier|[Bb]and|[Cc]ategory|[Gg]rade)(?:es|s)?\b)([A-Z]|[A-Z]?[a-z]{3,}(?: movers?| sellers?| lines?)?)\b[^.;|]{0,60}?\b(?:first|top)\s+(\d{1,2})\s?(?:%|per ?cent)[^.;|]{0,50}?\b([A-Z]|[A-Z]?[a-z]{3,}(?: movers?| sellers?| lines?)?)\b\s+(?:is |are |was |were |as |took |takes |covers |covering |being |for )?(?:the )?next\s+(\d{1,2})\s?(?:%|per ?cent)?[^.;|]{0,40}?\b([A-Z]|[A-Z]?[a-z]{3,}(?: movers?| sellers?| lines?)?)\b\s+(?:is |are |was |were |as |took |takes |covers |covering |being |for )?(?:the )?(?:rest|remain\w*|last|others?)\b/;
/** "Class A is the first 70% of cost, B the next 20% and C the rest": the rows ranked, added up from the top, and cut where the write-up cuts them. Kept only where it leaves as many in each class as the write-up counts. */
function cutUp(t: Table, prose: Sentence[], said: Said[]): void {
  const q = prose.map((s) => CLASSED.exec(s.text)).find(Boolean);
  if (!q || t.n < 12 || t.cols.some((c) => c.made && c.work)) return;
  const text = prose.map((s) => s.text).join(" ");
  if (!/\b(?:cumulative\w*|running total|rank\w*|pareto|added up from the (?:top|largest|biggest))\b/i.test(text)) return;
  const names = [q[2]!, q[4]!, q[6]!],
    word = cap((q[1] ?? "class").toLowerCase()),
    first = Number(q[3]),
    next = first + Number(q[5]);
  if (new Set(names).size < 3 || next >= 100 || t.cols.some((c) => c.type === "group" && names.every((n) => c.levels!.includes(n)))) return;
  const heard = (c: Col): number =>
      known(c).filter(
        (w) =>
          w.length > 2 &&
          new RegExp(`\\b${stem(w).replace(/[^\w]/g, ".")}`, "i").test(
            q[0]! + text.slice(Math.max(0, text.indexOf(q[0]!) - 200), text.indexOf(q[0]!)),
          ),
      ).length,
    nums = measured(t)
      .filter((c) => !c.made && c.type === "number" && c.num!.every((v, i) => !t.keep[i] || !has(c, i) || v >= 0))
      .sort((a, b) => heard(b) - heard(a)),
    y = nums[0];
  if (!y || (nums.length > 1 && !heard(y))) return;
  const rows = Array.from({ length: t.n }, (_, i) => i)
      .filter((i) => t.keep[i] && has(y, i))
      .sort((a, b) => y.num![b]! - y.num![a]!),
    all = rows.reduce((n, i) => n + y.num![i]!, 0);
  if (rows.length < 12 || !(all > 0)) return;
  // A row that crosses the line is put on either side of it by different people, so the write-up's own counts say which was meant.
  for (const over of [false, true]) {
    const lv = new Int16Array(t.n).fill(-1),
      rank = new Float64Array(t.n).fill(NaN),
      run = new Float64Array(t.n).fill(NaN);
    let sum = 0;
    rows.forEach((i, k) => {
      const was = (100 * sum) / all;
      sum += y.num![i]!;
      const now = (100 * sum) / all,
        at = over ? was : now;
      rank[i] = k + 1;
      run[i] = Number(now.toPrecision(12));
      lv[i] = at < first + (over ? 0 : 1e-9) ? 0 : at < next + (over ? 0 : 1e-9) ? 1 : 2;
    });
    const n = [0, 1, 2].map((k) => lv.filter((v) => v === k).length),
      got = n.filter((k) => said.some((s) => s.value === k && s.dp === 0 && s.role !== "place" && s.unit !== "%"));
    if (n.some((k) => !k) || new Set(got).size < 2 || new Set(got.filter((k) => k >= 10)).size < 1) continue;
    const thing = low(y).replace(/\s*\([^)]*\)/g, ""),
      thing1 = t.cols.find((c) => plainName(c.name).toLowerCase() === t.rowName.toLowerCase()),
      many = /^[A-Z]{2,}$/.test(thing1?.name ?? "") ? thing1!.name : t.rowName === "row" ? "row" : t.rowName,
      why = `ranked by ${thing}, added up from the most, and cut at ${first}% and ${next}% as the write-up says`,
      base = { gaps: t.n - rows.length },
      cname = free(t, word),
      rname = free(t, `${cap(many)}s, most ${thing} first`),
      sname = free(t, `Running share of ${thing}`);
    t.cols.push(
      {
        ...base,
        name: cname,
        short: cname,
        type: "group",
        dp: 0,
        raw: Array.from(lv, (k) => (k < 0 ? "" : names[k]!)),
        levels: names,
        lv,
        ordered: true,
        made: why,
      } as Col,
      { ...base, name: rname, short: rname, type: "number", dp: 0, raw: [], num: rank, rank: true, made: why } as Col,
      {
        ...base,
        name: sname,
        short: sname,
        type: "number",
        unit: "%",
        dp: 1,
        raw: [],
        num: run,
        made: why,
        work: {
          sum: why,
          each: Array.from({ length: t.n }, (_, i) => (lv[i]! < 0 ? "" : `${shown(y, i)} ${thing}, number ${rank[i]} from the most`)),
          centre: "mean",
          by: [
            { col: rname, as: "link" },
            { col: cname, as: "group" },
          ],
          hits: got.length,
          runs: {
            cuts: [
              [names[0]!, first, n[0]!],
              [names[1]!, next, n[1]!],
            ],
            row: cap(many),
            of: q[1] ? q[1].toLowerCase() : "",
          },
        },
      } as Col,
    );
    return;
  }
}
/** Whether a column that already stands there holds the same: then nothing has to be worked out. */
function parted(t: Table, a: Col, b: Col, power: number): boolean {
  return t.cols.some(
    (c) =>
      c !== a &&
      c !== b &&
      !!c.num &&
      !c.made &&
      (() => {
        let n = 0,
          ok = 0;
        for (let i = 0; i < t.n && n < 200; i++)
          if (t.keep[i] && has(a, i) && has(b, i) && has(c, i) && b.num![i]) {
            n++;
            const v = a.num![i]! ** power / b.num![i]!,
              w = c.num![i]!;
            if ([1, 100].some((k) => Math.abs(v * k - w) <= Math.max(0.6 * 10 ** -c.dp, Math.abs(w) * 0.006))) ok++;
          }
        return n > 2 && ok >= n * 0.9;
      })(),
  );
}
/** What a score is called: "worry score", by the write-up, and only where the word before "score" is one the answers are about. */
function scoreName(r: Run, text: string): string {
  const tally = new Map<string, number>();
  for (const m of text.matchAll(/\b([a-z][a-z-]+(?: [a-z][a-z-]+)?) (score|scale|index|total)s?\b/gi)) {
    const w = m[1]!
      .toLowerCase()
      .split(" ")
      .filter(
        (q) =>
          !/^(?:the|a|an|my|our|their|its|this|that|higher|lower|high|low|mean|median|average|total|overall|each|on|of|in|and|with|for|by|same|whole|final|every|item|likert|point|both|was|were|is|had|raw|summed)$/.test(
            q,
          ),
      );
    if (w.length) tally.set(w.join(" "), (tally.get(w.join(" ")) ?? 0) + (m[2]!.toLowerCase() === "score" ? 1.5 : 1));
  }
  const best = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (best) return `${cap(best)} score`;
  return /^[A-Z]{2,6}$/.test(r.stem.trim()) && new RegExp(`\\b${r.stem.trim()}\\b`).test(text) ? `${r.stem.trim()} score` : "";
}

/* ---------------- what it could be drawn as ---------------- */

export type View = { form: "time" | "cloud" | "marks" | "spreads"; x?: string; y: string; by?: string; says: string };
/** The pictures a worked column makes, the one its matches point at first: along a step, against another measure, or group by group. */
export function viewsOf(t: Table): View[] {
  const out: View[] = [],
    cols = t.cols.filter((c) => c.work),
    /* A sum made on the way to another is not what was found. */ last = cols.filter(
      (c) => !cols.some((d) => d !== c && d.work!.sum.includes(low(c))),
    ),
    rows = t.rowName === "row" ? "row" : t.rowName;
  for (const c of last.slice(0, 2)) {
    const w = c.work!,
      name = `${low(c)}${c.unit ? `, ${c.unit}` : ""}`,
      step = w.by.find((q) => q.as === "step"),
      group = w.by.find((q) => q.as === "group"),
      link = w.by.find((q) => q.as === "link"),
      of = (n: string) => t.cols.find((q) => q.name === n)!,
      first = w.by[0],
      add = (v: View) => {
        if (!out.some((q) => q.form === v.form && q.y === v.y)) out.push(v);
      };
    const links = () => link && add({ form: "cloud", x: link.col, y: c.name, says: `${name}, against ${low(of(link.col))}, a dot for each ${rows}` }),
      steps = () =>
        step &&
        add({
          form: "time",
          x: step.col,
          y: c.name,
          ...(group ? { by: group.col } : {}),
          says: `${name}, along ${low(of(step.col))}${group ? `, a line for each ${low(of(group.col))}` : ", every reading"}`,
        }),
      groups = () =>
        group &&
        add({ form: t.n > 400 ? "spreads" : "marks", y: c.name, by: group.col, says: `${name}, by ${low(of(group.col))}, a dot for each ${rows}` });
    if (w.runs) continue;
    if (first?.as === "link") links();
    steps();
    groups();
    links();
    if (!w.by.length && c === last[0]) add({ form: "marks", y: c.name, says: `${name}, a dot for each ${rows}` });
  }
  return out;
}
/** "A few of the parts make most of the cost": the running share as a curve, offered where the write-up cuts the rows into classes by it. */
export function runningOf(t: Table): { x: string; y: string; says: string } | null {
  const y = t.cols.find((c) => c.work?.runs),
    x = t.cols.find((c) => c.rank);
  return x && y
    ? {
        x: x.name,
        y: y.name,
        says: `${low(y)}, %, down the ${y.work!.runs!.row}s from the most, cut into ${y.work!.runs!.cuts.map((c) => c[0]).join(" and ")}`,
      }
    : null;
}
/** "Higher is worse" beside the name of a score, from the answer, and only where the write-up says which way it runs and doesn't say the opposite. */
export function wayOf(name: string, measure: string, all: readonly Sentence[]): string {
  const way = /\b((?:higher|lower|bigger|larger|smaller) (?:is|means) [a-z][a-z -]{2,22})$/i.exec(measure.trim())?.[1];
  if (!way || !/\b(?:score|index|scale|rating|ratio|rate)\b/i.test(name) || /higher|lower/i.test(name)) return "";
  const good = (s: string): number =>
      /\b(?:better|best|healthier|happier|safer|fitter|stronger)\b/i.test(s)
        ? 1
        : /\b(?:worse|worst|problems?|poorer|anxious|weaker|harm|risk|trouble|distress|pain)\b/i.test(s)
          ? -1
          : 0,
    up = (s: string): number => (/\b(?:lower|smaller)\b/i.test(s) ? -1 : 1);
  const told = all
    .map(
      (s) =>
        /\b(?:higher|lower|bigger|larger|smaller)\b[^.;]{0,60}?\b(?:means?|meant|indicat\w*|shows?|showed|is|are|was|were|=)\b[^.;]{2,40}/i.exec(
          s.text,
        )?.[0],
    )
    .filter((s): s is string => !!s);
  if (!told.length) return "";
  const mine = good(way) * up(way),
    theirs = told.map((s) => good(s) * up(s)).filter(Boolean);
  return mine && theirs.length && theirs.every((k) => k === mine) ? `${way[0]!.toLowerCase()}${way.slice(1)}` : "";
}
