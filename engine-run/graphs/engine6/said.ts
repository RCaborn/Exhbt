import { isMonth, sameWord, wordsOf, type Word } from "./alike";
import { shortUnit } from "./measure";
import { book, squash } from "./num";
import type { Copied } from "./plan";
import { kindOf, type Kind } from "./ways";

/**
 * What a sentence's words mean on one graph: which rows and places it names, where each part of it begins, and which
 * way its words point for the thing that was measured. "Quicker" is less for a time and more for a speed.
 */
export type Sort = Kind | "speed" | "star" | "place";
export type Shape = "dots" | "pairs" | "lines" | "shares" | "cloud" | "dates";
export type Field = {
  p: Copied;
  shape: Shape;
  rows: string[];
  pts: string[];
  V: (number | null)[][];
  /** Parts and wholes, for shares, whose V is the percentage. */ P?: (number | null)[][];
  unit?: string;
  sort: Sort | null;
  /** Whether more of it is better: 1, -1, or 0 when nobody can say. */ good: 1 | -1 | 0;
  count: boolean;
  /** The measure is itself a gain or a loss, and none is below nothing: "Water lost", "Average gain". */ sense: 1 | -1 | 0;
  /** Some above nothing and some below: the sign says which way each went. */ signed: boolean;
  limit?: number;
  /** The rows are steps of one thing: no layers, 1 layer, 2 layers. */ steps: number[] | null;
  /** Words of the measure, the rows, the places and what a row is. */ known: Word[];
  /** The words that say what was measured, and on what. */ subj: Word[];
  /** Words of other things measured in the same material. */ others: Word[];
  /** The measure's own word with its ending off: "round" of roundness, "happi" of happiness. */ stems: string[];
};
export const mean = (l: (number | null | undefined)[]): number | null => {
  const v = l.filter((x): x is number => x !== null && x !== undefined);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const LOSS = /\b(?:los(?:s|t|ses)|falls?|fell|drop(?:s|ped)?|slowdown|decrease|decline|reduction|shortfall|saving|saved|leaked)\b/i,
  GAIN = /\b(?:gain(?:s|ed)?|rises?|rose|raised|increase|growth|improvement)\b/i,
  CHANGE = /\b(?:change|difference|shift|swing)\b/i;
const GOOD =
    /\b(?:scores?|marks?|grades?|correct|accura\w*|germinat\w*|surviv\w*|yield|profit|sales|takings|pass(?:ed|es)?|hits|success\w*|complian\w*|attend\w*|shine|fitness|vo2|members?|gains?|meet(?:s|ing)?|met)\b/i,
  BAD =
    /\b(?:errors?|mistakes?|waste|complaints?|missed|late(?:ness)?|faults?|leak\w*|loss\w*|lost|delays?|waits?|costs?|pollut\w*|injur\w*|accidents?|infect\w*|flood\w*|mould)\b/i;
/** What sort of thing was measured, for the words that go with it. */
export function sortOf(unit: string | undefined, name: string): Sort | null {
  const u = unit === "µs" || unit === "us" ? "ms" : unit;
  if (/\bmagnitude\b/i.test(name) && !/quake|richter/i.test(name)) return "star";
  if (!u && /\b(?:finishing|league)?\s*(?:place|position|rank)\b/i.test(name)) return "place";
  if (
    u !== "%" &&
    ((/\b(?:speed|pace|tempo|velocity)\b/i.test(name) && !/^(?:s|min|h)$/.test(u ?? "")) ||
      (/\brate\b/i.test(name) && !!u) ||
      /(?:\/|\bper |\ba |\ban )\s?(?:s|sec|second|min|minute|h|hr|hour)s?$/i.test(u ?? "")) &&
    !/£|heat lost/i.test(`${u} ${name}`)
  )
    return "speed";
  return (
    kindOf(u && /^(?:%|points|weeks|days)$/.test(u) ? (/(?:weeks|days)/.test(u) ? "h" : "") : u, name) ??
    (!u && /\b(?:miles?|km|kilomet\w+|metres?)\b/i.test(name)
      ? "reach"
      : /\b(?:days?|weeks?|months?|hours?|minutes?)\b/i.test(name) &&
          !/\b(?:per|a|each|every|in|of|at|after|on)\s+(?:the\s+)?(?:\d+\s+)?(?:days?|weeks?|months?|hours?|minutes?)\b/i.test(name)
        ? "time"
        : null)
  );
}
/** The number of a step: "3%", "20 s rest", "2 layers", "None", "Under 30 min". */
function stepOf(name: string): number | null {
  const w = wordsOf(name).find((x) => x.n !== undefined && !x.code);
  if (!w) return /^(?:no|none|zero|without|control)\b/i.test(name) ? 0 : null;
  const t =
      /^\s*(?:(under|less than|up to|below)|(over|more than|above))?\D*?[\d.]+\s*((?!to\b|and\b)[a-z]+)?(?:\s*(?:to|-|\u2013|and)\s*[\d.]+\s*([a-z]+))?/i.exec(
        name,
      ),
    far = t ? (SPAN[spanWord(t[3])] ?? SPAN[spanWord(t[4])]) : undefined;
  return w.n! * (far ?? 1) * (t?.[1] ? 0.999 : t?.[2] || /\d\s*(?:\+|or (?:more|over|older))/.test(name) ? 1.001 : 1);
}
/** Seconds in each word for a length of time. */
export const SPAN: Record<string, number> = book({
  ms: 0.001,
  millisecond: 0.001,
  s: 1,
  sec: 1,
  second: 1,
  min: 60,
  minute: 60,
  h: 3600,
  hr: 3600,
  hour: 3600,
  day: 86400,
  week: 604800,
  fortnight: 1209600,
});
export const spanWord = (w?: string): string => {
  const l = (w ?? "").toLowerCase();
  return l in SPAN ? l : l.replace(/s$/, "");
};
export function fieldOf(p: Copied, others: string[] = []): Field | null {
  const vals = p.rows.map((r) => r.cells.map((c) => (c ? c.v : null))),
    all = vals.flat().filter((v): v is number => v !== null);
  if (!all.length) return null;
  const shares = p.kind === "shares",
    unit = shares ? "%" : (p.unit ?? p.tail),
    name = p.measure,
    V = shares ? vals.map(([a, b]) => [a !== null && a !== undefined && b ? (100 * a) / b : null]) : vals,
    low = all.some((v) => v < 0),
    n = p.rows.map((r) => stepOf(r.name)),
    up = n.length > 2 && n.every((x) => x !== null) && (n.every((x, i) => !i || x! > n[i - 1]!) || n.every((x, i) => !i || x! < n[i - 1]!));
  const words = (l: string[]) =>
      l
        .flatMap(wordsOf)
        .filter(
          (w) =>
            !w.small &&
            w.n === undefined &&
            !/^(?:mean|average|median|total|number|count|rate|share|percentage|figure|change|amount|level)$/.test(w.w),
        ),
    known = words([name, p.tail ?? "", p.rowIs, p.rowsAre, p.acrossName ?? "", ...p.rows.map((r) => r.name), ...p.across.map((a) => a.name)]),
    sort = sortOf(p.kind === "shares" ? undefined : unit, headOf(name));
  known.push(...wordsOf(sort ? (CALLED[sort] ?? "") : ""));
  const subj = [
    ...words([headOf(name), p.tail ?? "", p.rowIs, p.rowsAre, ...p.rows.map((r) => r.name)]),
    ...wordsOf(sort ? (CALLED[sort] ?? "") : ""),
  ];
  return {
    p,
    shape: (p.kind === "sides" ? "pairs" : p.kind) as Shape,
    rows: p.rows.map((r) => r.name),
    pts: shares || p.kind === "dots" || p.kind === "dates" ? [] : p.across.map((a) => a.name),
    V,
    ...(shares ? { P: vals } : {}),
    ...(unit ? { unit } : {}),
    sort,
    good: sort === "place" ? -1 : GOOD.test(name) ? 1 : BAD.test(name) ? -1 : 0,
    count: !unit,
    sense: low || shares ? 0 : LOSS.test(name) ? -1 : GAIN.test(name) ? 1 : 0,
    signed: low && (CHANGE.test(name) || LOSS.test(name) || all.some((v) => v > 0)),
    ...(p.limit?.on === "values" ? { limit: p.limit.v } : {}),
    steps: up ? (n as number[]) : null,
    known,
    subj,
    others: words(others).filter((w) => !subj.some((k) => same(k, w)) && !words([name]).some((k) => same(k, w))),
    stems: wordsOf(name).flatMap((w) => (/.{3}ness$/.test(w.w) ? [w.w.slice(0, -4)] : [])),
  };
}

/* ---------------- names in a sentence ---------------- */

const core = (w: string) => {
  const c = w.replace(/(?:ings?|ists?|iers?|ies|ers?|ed|es|e|y|s)$/, "");
  return c.length >= 3 ? c : w;
};
/** "Cycling" and "cycle", "shaded" and "shade", and other words for the same thing. */
export const same = (a: Word, b: Word): boolean => {
  const v = sameWord(a, b);
  return (
    v >= 0.85 ||
    (v >= 0.8 && Math.min(a.w.length, b.w.length) > 3) ||
    (a.n === undefined && b.n === undefined && a.w.length > 3 && b.w.length > 3 && core(a.w) === core(b.w))
  );
};
export type Ent = { of: "row" | "pt"; ks: number[]; at: number; end: number };
export type Masked = {
  raw: string;
  /** The sentence with every name taken out and its length kept, so "Over 3 hours" is never read as more. */ s: string;
  ents: Ent[];
};
export const ROW = "\u2460",
  PT = "\u2461",
  HELD = new RegExp(`[${ROW}${PT}]`);
const NO = /^(?:no|not|never|without|none|non|zero|nought|nil|neither|[a-z]+n't)$/i,
  NEGATIVE = /^(?:no|not|without|none|never|non)\b/i;
const PLACED =
  /(?:\b(?:aged?|at|in|by|from|until|till|since|after|before|between|with|for|the|a|week|day|month|year|term|round|step|hour|minute|session|visit|race|and|or|to|over|under)\s+(?:about |just |only )?|[,&]\s*|^)$/i;
const STATS =
  /^(?:mean|average|median|total|all|both|each|every|other|any|same|day|week|month|year|part|set|group|time|number|no|not|new|old|first|second|last|long|short|high|low|big|small)$/;
/** The number has its own word before it, or stands in a list that does. */
const labelled = (before: string, run: string, label: string): boolean =>
  new RegExp(`\\b${label.slice(0, 4)}[a-z]*\\s?\\d`, "i").test(run) ||
  new RegExp(`\\b${label.slice(0, 4)}[a-z]*\\s+(?:[a-z\\d.]+(?:\\s*,\\s*|\\s+(?:and|to|or|&)\\s+))*[a-z\\d]?$`, "i").test(before) ||
  new RegExp(`\\b${label.slice(0, 4)}[a-z]*\\s+[a-z]+$`, "i").test(run);
/** "Median wait" of "Median wait for a reserved judgment": the thing itself, before what it is of. "Number of visits" is visits. */
const headOf = (name: string): string => {
  const x = /^(\S.*?)\s(?:for|of|in|on|at|per|to|from|after|before|by)\s/i.exec(name.replace(/\(.*\)/, ""));
  return x &&
    wordsOf(x[1]!).some(
      (w) =>
        !w.small && w.n === undefined && !/^(?:mean|average|median|total|number|count|rate|share|percentage|figure|change|amount|level)$/.test(w.w),
    )
    ? x[1]!
    : name;
};
/** What people call a measure of each sort. */
const CALLED: Partial<Record<Sort, string>> = {
  time: "time wait",
  heat: "temperature heat",
  cost: "money cost price pay",
  size: "size weight mass",
  reach: "distance length",
  speed: "speed pace",
};
/** The word goes with a noun after it: the "cannula" of "Cannula records met", and not the "Leeds" of "Leeds was quickest". */
const describes = (after: string): boolean => {
  const w = /^\s([a-z]{3,})\b/.exec(after)?.[1];
  return (
    !!w &&
    !/ed$|^(?:was|were|are|had|has|have|did|does|rose|fell|came|took|takes|got|gets|went|goes|beats?|won|lost|kept|keeps|stayed|held|gave|gives|made|makes|costs?|grew|ran|led|leads|needs?|shows?|met|only|just|also|still|then|than|when|while|with|without|after|before|over|under|more|less|most|least|first|last|again|and|but|for|from|the|not|never|by|came)$/.test(
      w,
    )
  );
};
type Hit = Ent & { full: number; much: number };
/** The words of a name that come after "for", "of" or "in": "cannula" in "Reason for cannula". They don't stand for it when they only say which kind of row is meant. */
const asides = (name: string): string[] => {
  const x = /^(\S.*?)\s(?:for|of|in|on|at|with|per|to)\s(.+)$/i.exec(name.replace(/\(.*\)/, ""));
  return x && wordsOf(x[1]!).some((w) => !w.small) && !/^(?:after|before|over|under|phone)\b/i.test(name) ? wordsOf(x[2]!).map((w) => w.w) : [];
};
/** A block of years: "1745-49", "1745\u20131749". */
const BLOCK = /^(1\d{3}|20\d\d)\s?(-|\u2013|to)\s?(\d{4}|\d{2})$/;
/** Where a sentence names a row or a place across. Words that two rows share name them both: "the shaded plots". */
export function masked(f: Field, raw: string): Masked {
  const toks = [...raw.matchAll(/\d[\d,]*(?:\.\d+)?(?:st|nd|rd|th)?|[A-Za-zÀ-ÿµ\u0370-\u03ff]+(?:'[a-z]+)?|[%£]/g)].map((x) => ({
      at: x.index,
      end: x.index + x[0].length,
      t: x[0],
      w: wordsOf(x[0].replace(/'s$/, "")).map((w) => (w.n !== undefined && /[A-Za-z]/.test(raw[x.index - 1] ?? "") ? { ...w, code: true } : w)),
    })),
    found: Hit[] = [],
    weak = wordsOf([f.p.measure, f.p.rowIs, f.p.rowsAre].join(" ")).filter((w) => !w.small && w.n === undefined),
    rowWord = wordsOf(`${f.p.rowIs} ${f.p.rowsAre}`).filter((w) => !w.small);
  const look = (names: string[], of: "row" | "pt") => {
    const W = names.map((n) => {
        const w = wordsOf(n),
          big = w.filter((x) => !x.small);
        return big.length ? big : w;
      }),
      rare = new Map<string, number>();
    for (const w of W) for (const x of new Set(w.map((q) => q.w))) rare.set(x, (rare.get(x) ?? 0) + 1);
    const weigh = (w: Word) => 1 / (rare.get(w.w) ?? 1);
    names.forEach((name, k) => {
      const own = W[k]!;
      if (!own.length) return;
      const group = own.filter((w) => w.n === undefined && !w.code && rare.get(w.w)! < names.length),
        kin = of === "row" && group.length > 0 && group.length < own.length && group.every((w) => rare.get(w.w)! > 1) ? group : null,
        digits = own.every((w) => w.n !== undefined && !w.code),
        not = NEGATIVE.test(name),
        nothing = not && own.length === 1,
        twin = !not && names.some((n, z) => z !== k && NEGATIVE.test(n) && W[z]!.some((w) => own.some((o) => same(o, w)))),
        months = own.filter((w) => isMonth(w.w));
      const fits = (q: Word, w: Word) =>
          w.code ? !!q.code && q.n === w.n : w.nth !== undefined || w.n !== undefined ? sameWord(q, w) >= 0.9 : same(q, w),
        hit = toks.map((t) => own.some((w) => t.w.some((q) => fits(q, w)))),
        side = asides(name),
        /* its first words tell it from the rest without the aside */ headed =
          side.length > 0 && own.some((w) => !side.includes(w.w) && rare.get(w.w) === 1),
        label = /^([A-Za-z]+)\s?\d+/.exec(name)?.[1];
      for (let a = 0; a < toks.length; a++) {
        if (!hit[a]) continue;
        let b = a;
        const got = new Set<Word>();
        for (let i = a; i < toks.length && got.size < own.length; i++) {
          if (i > a && /[;:!?()]|[.,]\s/.test(raw.slice(toks[i - 1]!.end, toks[i]!.at)) && !/,/.test(name)) break;
          if (hit[i]) {
            const had = got.size;
            own.forEach((w) => {
              if (toks[i]!.w.some((q) => fits(q, w))) got.add(w);
            });
            if (got.size > had) b = i;
            else if (i > a) break;
          } else if (!toks[i]!.w.every((w) => w.small)) break;
        }
        const no = toks.slice(Math.max(0, a - 2), b + 1).some((t) => NO.test(t.t));
        if (
          (not && !no) ||
          (twin && no) ||
          ((nothing || (got.size === 1 && /^no$/i.test(toks[a]!.t))) &&
            toks[a + 1] &&
            /^(?:sign|difference|change|evidence|effect|clear|more|fewer|less|longer|real|doubt|better|worse|[a-z]+er)$/i.test(toks[a + 1]!.t))
        )
          continue;
        // "The first eight weeks" isn't "before".
        if (a === b && /^(?:first|last|next)$/i.test(toks[a]!.t) && toks[a + 1]?.w.some((w) => w.n !== undefined)) continue;
        const at = toks[a]!.at,
          end = toks[b]!.end,
          all = own.reduce((n, w) => n + weigh(w), 0);
        let full = [...got].reduce((n, w) => n + weigh(w), 0) / (all || 1);
        // "The fridge runs" are runs 4, 5 and 6: what they share, and their numbers only tell them apart.
        if (kin?.every((w) => got.has(w))) full = Math.max(full, 0.5);
        // "R2" for "R2 Moor Gate": a code at the front of a name stands for it.
        if (/^[A-Za-z]{1,3}\d{1,3}(?=\s+\S)/.exec(name)?.[0]?.toLowerCase() === raw.slice(at, end).toLowerCase()) full = Math.max(full, 0.9);
        // "People who did the other room first" are a group of people.
        if (
          /^\s+(?:condition\s+)?(?:first|second|last)\b/i.test(raw.slice(end)) &&
          /\b(?:did|had|took|saw|heard|started with)\s+(?:the\s+)?$/i.test(raw.slice(0, at))
        )
          continue;
        // "In March" is every reading of that month, when no day is given.
        if (
          months.length &&
          [...got].some((w) => months.includes(w)) &&
          !toks.slice(Math.max(0, a - 1), b + 2).some((t) => t.w.some((w) => w.n !== undefined && w.n < 32))
        )
          full = Math.max(full, 0.6);
        // "Run 3" is run three, and never three runs. "Years 9 and 11" names both.
        if (label && [...got].some((w) => w.n !== undefined) && !labelled(raw.slice(0, at + 1), raw.slice(at, end), label)) continue;
        // "The dressing" for "Dressing clean, dry and intact": its first word, when no other name has it.
        if (got.has(own[0]!) && own.length > 1 && own[0]!.n === undefined && weigh(own[0]!) === 1 && !STATS.test(own[0]!.w))
          full = Math.max(full, 0.5);
        // The one word that is left of "No tutor" is enough for "Had a tutor" when nothing says no.
        if (names.some((n, z) => z !== k && NEGATIVE.test(n) && [...got].some((w) => W[z]!.some((o) => same(o, w)))) && !not && names.length < 4)
          full = Math.max(full, 0.6);
        // Part of a name has to be what tells it: never the measure's own word, "after" on its own, or the "cannula" of "Reason for cannula" in "cannula standards".
        if (
          full < 0.45 ||
          (full < 0.95 &&
            !own.every((w) => weak.some((x) => same(x, w))) &&
            [...got].every(
              (w) =>
                weak.some((x) => same(x, w)) ||
                /^(?:after|before|over|under|above|below|more|less|later|earlier|all|both|each|every|other|any|day|week|month|year|part|set|group|time)$/.test(
                  w.w,
                ) ||
                (side.includes(w.w) && (toks[b + 1]?.w.some((q) => rowWord.some((x) => same(x, q))) || (headed && describes(raw.slice(end))))),
            ))
        )
          continue;
        // A bare number is a place only where a place would stand: "at 60 degrees", "in 1885", "week seven".
        if (full < 0.95 && !digits && /\d\s$/.test(raw.slice(0, at)) && !own.some((w) => w.n !== undefined)) continue;
        if (digits && own.length > 1 && got.size < own.length) continue;
        // "The 40 N/mm² limit" isn't 40% glass.
        if (
          digits &&
          f.unit &&
          f.unit !== shortUnit(f.p.acrossUnit) &&
          !squash(name).includes(f.unit) &&
          raw.slice(end).trimStart().startsWith(f.unit)
        )
          continue;
        if (
          ((digits ||
            (own.some((w) => w.n !== undefined) &&
              own.every((w) => (w.n !== undefined && !w.code) || w.w in SPAN) &&
              [...got].every((w) => w.n !== undefined))) &&
            !PLACED.test(raw.slice(0, at)) &&
            !(/[a-z]{3}/i.test(name)
              ? wordsOf(raw.slice(end).split(/\s+/).slice(0, 3).join(" ")).some((q) =>
                  wordsOf(name).some((w) => w.n === undefined && !/^(?:to|and|or|under|over)$/.test(w.w) && w.w === q.w),
                )
              : /^\s?(?:%|°|[a-z]+\b)/.test(raw.slice(end)))) ||
          (digits &&
            /[£$€]\s?$|\b(?:to|than|of|by)\s+(?:about |just |only |nearly )?$/i.test(raw.slice(0, at)) &&
            !unitAfter(f, name, raw.slice(end)))
        )
          continue;
        found.push({ of, ks: [k], at, end, full, much: got.size });
      }
    });
  };
  look(f.rows, "row");
  if (f.pts.length) look(f.pts, "pt");
  // "From 1745", where the places are blocks of years: 1745 is in "1745-49".
  const blocks = f.pts.map((n) => {
    const x = BLOCK.exec(n.trim());
    return x ? ([Number(x[1]), Number(x[3]!.length === 4 ? x[3] : `${x[1]!.slice(0, -x[3]!.length)}${x[3]}`)] as const) : null;
  });
  if (blocks.filter(Boolean).length > 1)
    for (const t of toks) {
      if (
        !/^1\d{3}$|^20\d\d$/.test(t.t) ||
        /^\s?[-\u2013/]\s?\d/.test(raw.slice(t.end)) ||
        /\d\s?[-\u2013/]\s?$/.test(raw.slice(0, t.at)) ||
        !PLACED.test(raw.slice(0, t.at))
      )
        continue;
      const y = Number(t.t),
        ks = blocks.flatMap((b, k) => (b && y >= b[0] && y <= b[1] ? [k] : []));
      if (ks.length === 1) found.push({ of: "pt", ks, at: t.at, end: t.end, full: 0.9, much: 1 });
    }
  if (f.shape === "lines" || f.shape === "pairs")
    for (const [re, k] of [
      [
        /\b(?:at first|at the (?:start|beginning|outset)|to begin with|(?:the )?(?:first|opening|earliest) (?:day|race|week|month|year|term|reading|round|visit|lap|set|session|point|time|test)s?)\b/gi,
        0,
      ],
      [
        /\b(?:(?:at|by|in) the end|(?:the )?(?:last|final|latest) (?:day|race|week|month|year|term|reading|round|visit|lap|set|session|point|time|test)s?)\b/gi,
        f.pts.length - 1,
      ],
      ...(f.shape === "lines" && f.pts.length > 4
        ? [
            [
              /\b(?:(?:in|near|around|at|by)\s+the\s+middle\b(?!\s+(?:class|stump|aged?|school|ear|row|third|group))|half-?\s?way(?:\s+(?:through|along))?\b|midway\b)/gi,
              -1,
            ] as const,
          ]
        : []),
    ] as const)
      for (const x of raw.matchAll(re))
        found.push({
          of: "pt",
          ks: k < 0 ? f.pts.map((_, j) => j).filter((j) => j >= Math.floor(f.pts.length / 3) && j < Math.ceil((2 * f.pts.length) / 3)) : [k],
          at: x.index,
          end: x.index + x[0].length,
          full: 0.5,
          much: 1,
        });
  found.sort((a, b) => Math.round((b.full - a.full) * 20) || b.much - a.much || a.end - a.at - (b.end - b.at));
  const kept: Hit[] = [];
  for (const h of found) {
    const over = kept.filter((k) => h.at < k.end && k.at < h.end),
      twin = over.find((k) => k.of === h.of && Math.abs(k.full - h.full) < 0.05 && k.at === h.at && k.end === h.end);
    if (twin) twin.ks.push(...h.ks);
    else if (!over.length) kept.push({ ...h, ks: [...h.ks] });
  }
  kept.sort((a, b) => a.at - b.at);
  let s = "",
    last = 0;
  const ents: Ent[] = [];
  // "Early March" is the first of its readings, and "late March" the last.
  const some = (k: Hit): number[] => {
    const l = [...new Set(k.ks)].sort((a, b) => a - b),
      part = l.length > 1 && k.of === "pt" ? /\b(early|late|mid)(?:\s+in)?[\s-]+$/i.exec(raw.slice(0, k.at))?.[1]?.toLowerCase() : undefined;
    return part === "early"
      ? l.slice(0, 1)
      : part === "late"
        ? l.slice(-1)
        : part
          ? l.slice(Math.floor((l.length - 1) / 2), Math.ceil((l.length + 1) / 2))
          : l;
  };
  for (const k of kept) {
    s += raw.slice(last, k.at) + (k.of === "row" ? ROW : PT).repeat(k.end - k.at);
    ents.push({ of: k.of, ks: some(k), at: k.at, end: k.end });
    last = k.end;
  }
  return { raw, s: s + raw.slice(last), ents };
}
/** "60" is the name, and "60°" or "60 degrees" is how it is said. */
const unitAfter = (f: Field, name: string, after: string): boolean => {
  const u = squash(name).replace(/^[\d.,\s]+/, "") || shortUnit(f.p.acrossUnit) || "";
  return (!!u && after.trimStart().toLowerCase().startsWith(u.toLowerCase().slice(0, 3))) || (/^\s?(?:°|degrees)/.test(after) && u.startsWith("°"));
};

export type Clause = {
  s: string;
  at: number;
  rows: number[];
  pts: number[];
  /** Places in the clause's own count of letters. */ ents: Ent[];
  /** It gives a reason and claims nothing of its own. */ why: boolean;
};
const NEXT =
  /[;:!?.](?=\s)|,(?=\s)|\s(?=(?:but|while|whereas|and|then|yet|although|though|even though|because|since(?=\s+(?:the|it|they|we|there|he|she)\b)|so that|which|where)\s)/g;
/** The parts of a sentence that each say one thing. Names joined by "and" stay together. */
export function clausesOf(m: Masked): Clause[] {
  const cuts = [...m.s.matchAll(NEXT)]
    .map((x) => x.index)
    .filter((at) => {
      const a = m.ents.filter((e) => e.end <= at).at(-1),
        b = m.ents.find((e) => e.at >= at);
      return (
        !(a && b && a.of === b.of && /^[\s,]*(?:and|or|&)?[\s,]*(?:the\s+|in\s+|at\s+|on\s+)?$/i.test(m.s.slice(a.end, b.at).replace(/^'s/, ""))) &&
        !(/^\sand\s/i.test(m.s.slice(at, at + 5)) && /\bbetween\s+[^,;]*$/i.test(m.s.slice(0, at)))
      );
    });
  // "Five minutes on, pulses had dropped": where or when it was, and what follows is what happened there.
  const lead = cuts.length && m.s[cuts[0]!] === "," ? m.s.slice(0, cuts[0]) : "";
  if (
    lead &&
    m.ents.some((e) => e.of === "pt" && e.end <= cuts[0]!) &&
    !m.ents.some((e) => e.of === "row" && e.at < cuts[0]!) &&
    lead.replace(/\u2461+/g, "x").split(/\s+/).length < 5
  )
    cuts.shift();
  const from = [0, ...cuts];
  return from
    .map((a, i): Clause => {
      const b = from[i + 1] ?? m.s.length,
        ents = m.ents.filter((e) => e.at >= a && e.end <= b).map((e) => ({ ...e, at: e.at - a, end: e.end - a })),
        pick = (of: "row" | "pt") => [...new Set(ents.filter((e) => e.of === of).flatMap((e) => e.ks))],
        s = m.s.slice(a, b);
      return { s, at: a, ents, rows: pick("row"), pts: pick("pt"), why: /^\s*(?:because|since|so that|which|where)\b/i.test(s) };
    })
    .filter((c) => /[A-Za-z\d]/.test(c.s) || c.ents.length);
}

/* ---------------- which way a word points ---------------- */

const ENDS: Record<Sort, [less: string, more: string]> = {
  time: ["fast quick soon early short brief snappy prompt", "slow late long"],
  speed: ["slow", "fast quick"],
  cost: ["cheap", "dear pricey costly"],
  heat: ["cool cold chilly", "warm hot"],
  force: ["soft loose gentle weak slack easy", "hard stiff tight firm tough strong"],
  sound: ["quiet soft calm", "loud noisy"],
  reach: ["near close short shallow low", "far long deep high tall"],
  light: ["dim dark gloomy", "bright light"],
  wet: ["dry", "wet damp rainy soggy humid"],
  age: ["young new", "old"],
  size: ["small light thin narrow fine", "big large heavy thick wide coarse"],
  star: ["bright", "faint dim"],
  place: ["high good", "low bad"],
};
type Form = { base: string; est: boolean };
const FORMS = new Map<string, Form>(),
  BASES = new Map<string, [Sort, 1 | -1][]>();
for (const [sort, [less, more]] of Object.entries(ENDS) as [Sort, [string, string]][])
  for (const [l, way] of [
    [less, -1],
    [more, 1],
  ] as const)
    for (const w of l.split(" ")) {
      BASES.set(w, [...(BASES.get(w) ?? []), [sort, way]]);
      const stem =
        w === "far"
          ? "furth"
          : w.endsWith("e")
            ? w.slice(0, -1)
            : /[^aeiou]y$/.test(w)
              ? `${w.slice(0, -1)}i`
              : /^(?:big|hot|wet|thin|dim)$/.test(w)
                ? w + w.at(-1)
                : w;
      FORMS.set(`${stem}er`, { base: w, est: false });
      FORMS.set(`${stem}est`, { base: w, est: true });
    }
FORMS.set("farther", { base: "far", est: false });
FORMS.set("farthest", { base: "far", est: true });
const MORE =
    /^(?:more|most|higher|highest|bigger|biggest|larger|largest|greater|greatest|top|maximum|busier|busiest|commoner|commonest|likelier|likeliest|fuller|fullest|favourite|main|richer|richest)$/,
  FEWER = /^(?:less|least|fewer|fewest|lower|lowest|smaller|smallest|minimum|rarer|rarest|emptier|emptiest|poorer|poorest)$/;
/** One word: 1 for more of what was measured, -1 for less, 0 for one end or the other, null when it is about something else. */
export function wayOf(
  f: { sort: Sort | null; good: 1 | -1 | 0; count: boolean; stems?: string[]; sense?: 1 | -1 | 0 },
  word: string,
): 1 | -1 | 0 | null {
  const w = word.toLowerCase(),
    g = FORMS.get(w),
    own = g ? BASES.get(g.base)!.find(([s]) => s === f.sort) : undefined;
  /* "Kept warmest", on a scale of how far each cooled: least of it is warmest. */ if (own)
    return f.sense && /^(?:warm|hot|cool|cold)/.test(w) ? ((own[1] * f.sense) as 1 | -1) : own[1];
  if (ofStem(f, w)) return 1;
  if (/^(?:best|better|winner)$/.test(w)) return f.good;
  if (/^(?:worst|worse)$/.test(w)) return -f.good as 1 | -1 | 0;
  if (MORE.test(w)) return f.sort === "place" || f.sort === "star" ? (/^(?:top|main|favourite)$/.test(w) ? -1 : 0) : 1;
  if (FEWER.test(w)) return f.sort === "place" || f.sort === "star" ? 0 : -1;
  if (/^quiet(?:er|est)$/.test(w) && f.count && !f.sort) return -1;
  return g ? null : 0;
}
/** "Rounder" where roundness was measured, "happiest" where happiness was. */
const ofStem = (f: { stems?: string[] }, w: string): boolean => {
  const e = /^(.{3,}?)(?:er|est)$/.exec(w)?.[1];
  return !!e && !!f.stems?.some((s) => s === e || (s === e.slice(0, -1) && e.at(-1) === e.at(-2)));
};
export type Dir = {
  way: 1 | -1;
  at: number;
  end: number;
  word: string;
  verb: boolean;
  /** "Got quieter": it changed, and it can still be quieter than another. */ got?: boolean;
};
const UP =
  /\b(?:lengthen(?:ed|s|ing)|rose|risen|ris(?:es?|ing)|increas(?:ed?|es|ing)|grew|grows?|grown|growing|gain(?:ed|s|ing)?|climb(?:ed|s|ing)?|jumped|jumps|rais(?:ed?|es|ing)|boost(?:ed|s|ing)?|lift(?:ed|s|ing)|soar(?:ed|s)|recover(?:ed|s)|rallied|bounced back|swelled|doubl(?:ed|es)|trebl(?:ed|es)|tripl(?:ed|es)|quadrupled)\b/gi;
const DOWN =
  /\b(?:shorten(?:ed|s|ing)|fell|fall(?:s|en|ing)?|decreas(?:ed?|es|ing)|dropp(?:ed|ing)|drops?|cut(?:s|ting)?|lower(?:ed|s|ing)|reduc(?:ed?|es|ing)|shr[aiu]nks?|shrinking|declin(?:ed?|es|ing)|lost|los(?:es?|ing)|slipp(?:ed|ing)|slips?|sank|sunk|dipp(?:ed|ing)|dips|slid|tumbled|plunged|crashed|collapsed|halv(?:ed|es)|dwindled|eased)\b/gi;
const TURN: Partial<Record<Sort, [RegExp | null, RegExp | null]>> = {
  heat: [/\b(?:cooled|cools|cooling|chilled|cool(?= (?:more|less|down|off|faster|slower)\b))\b/gi, /\b(?:warmed|warms|warming|heated|heats)\b/gi],
  time: [/\b(?:sped up|speeds? up|speeded up|quicken(?:ed|s))\b/gi, /\bslow(?:ed|s)\b/gi],
  speed: [/\bslow(?:ed|s)\b/gi, /\b(?:sped up|speeds? up|speeded up|quicken(?:ed|s))\b/gi],
  light: [/\b(?:dimmed|darkened|faded)\b/gi, /\bbrightened\b/gi],
  star: [/\bbrightened\b/gi, /\b(?:faded|dimmed|fades|dims)\b/gi],
  wet: [/\bdr(?:ied|ies)\b/gi, null],
  sound: [/\b(?:quietened|quietens|hushed)\b/gi, null],
  force: [/\b(?:softened|softens|weakened|weakens|loosened)\b/gi, /\b(?:hardened|hardens|stiffened|stiffens|strengthened|strengthens|tightened)\b/gi],
};
const known = (f: Field, s: string) => {
  const w = wordsOf(s).filter((x) => !x.small && x.n === undefined)[0];
  return !!w && f.known.some((k) => same(k, w));
};
/** What follows says it isn't about the numbers: "fell asleep", "dropped out", "cut from each batch", "swatches were lost". */
function idle(f: Field, s: string, at: number, end: number): boolean {
  const w = s.slice(at, end).toLowerCase(),
    after = s.slice(end),
    before = s.slice(0, at);
  if (/^\s+(?:asleep|apart|off|out|into|ill|behind|short|in love|open|away)\b/i.test(after)) return true;
  // "Fell over" and "fell for it". "Fell over ten years" and "fell between 2022 and 2024" are about the numbers.
  if (/^\s+(?:over|between|for)\s*(?:$|[.,;:]|(?:and|but|while|when|as|it|him|her|them|the (?:two|gap|cracks))\b)/i.test(after)) return true;
  if (
    /^(?:jumps|drops|falls|rises|gains|slips|dips|cuts|increases|decreases|declines)$/.test(w) &&
    !before.trim() &&
    /^\s*(?:$|,|and\b|are\b|were\b|of\b)/i.test(after)
  )
    return true;
  if (/^improved$/.test(w) && /\b(?:the|a|an|our|my|this|new)\s+$/i.test(before)) return true;
  if (/\b(?:stop(?:s|ped)?|ceased|kept from|keeps from|stopped it)\s+$/i.test(before)) return true;
  if (
    /^(?:rise|fall|drop|gain|increase|decrease|cut|jump|climb|decline|loss|slip|dip|grow)$/.test(w) &&
    /(?:\b(?:the|a|an|its|each|every|own|this|that|their|our|no|biggest|largest|smallest|sharpest|steepest|small|big|sharp|steep)|'s|s')\s+(?:(?!to\b|will\b|did\b|made\b|let\b)[a-z\d-]+\s+){0,3}$/i.test(
      before,
    )
  )
    return true;
  if (/^lost$/.test(w) && /\b(?:was|were|is|are|be|been|get|got)\s+(?:[a-z]+\s+)?$/i.test(before)) return true;
  if (/^cut/.test(w)) return (!/^\s+(?:by|to|the|their|its)\b/i.test(after) && !known(f, after)) || /\bthe\s+$/i.test(before);
  if (/^(?:dropped|drops?|lost|los\w+|raised)$/.test(w) && /^\s+(?:a|an|some|his|her|my|our)\b/i.test(after)) return true;
  if (/^(?:grew|grows?|grown|growing)$/.test(w) && FORMS.has((/^\s+(?:the\s+)?([a-z]+)/i.exec(after)?.[1] ?? "").toLowerCase())) return true;
  // The noun of a thing, and not what it did: "the jumps", "drops of dye", "a rise of 2".
  if (
    /^(?:jumps|drops?|falls?|rises?|gains?|slips?|dips|cuts?|increases?|decreases?|declines?)$/.test(w) &&
    /\b(?:the|a|an|of|each|every|any|this|that|big|small|sharp|steep|largest|biggest|\d+)\s+$/i.test(before)
  )
    return !/^\s+(?:in|of|after|from)\b/i.test(after);
  return false;
}
/** "Got quieter", "became much rounder": it changed, and the word says which way. */
const GOT =
  /\b(?:get(?:s|ting)?|got|becomes?|became|becoming|grew|grows?|growing|went|goes|turned|turns)\s+(?:(?:even|much|slightly|steadily|gradually|a (?:little|bit|lot)|far|still)\s+)*$/i;
/** The words of direction in a stretch of words, read for what was measured. */
export function dirs(f: Field, s: string): Dir[] {
  const out: Dir[] = [],
    add = (re: RegExp | null | undefined, way: 1 | -1, verb = true) => {
      if (re) for (const x of s.matchAll(re)) out.push({ way, at: x.index, end: x.index + x[0].length, word: x[0], verb });
    },
    turn = f.sort ? TURN[f.sort] : undefined;
  add(turn?.[0], -1);
  add(turn?.[1], 1);
  if (f.good) {
    add(/\bimprov(?:ed|es|ing)\b/gi, f.good);
    add(/\b(?:worsen(?:ed|s|ing)|deteriorated)\b/gi, -f.good as 1 | -1);
  }
  if (f.sort !== "star") {
    const flip = f.sort === "place" ? -1 : 1;
    add(UP, flip as 1 | -1);
    add(DOWN, -flip as 1 | -1);
    for (const x of s.matchAll(
      /(?:\b(?:went|goes|go|going|gone|crept|edged|moved|shot|drifted|was|were|is|are|still)\s+(?:back |straight |slowly |well |still )?|\d\S*\s+(?:[a-z%]+\s+)?|^\s*,?\s*|\b(?:only|just)\s+)(up|down)\b(?!\s+(?:to\b(?!\s+\d)|at|on|north|south|and running|for|in the))/gi,
    )) {
      if (/^up$/i.test(x[1]!) && /^\s+to\b/i.test(s.slice(x.index + x[0].length))) continue;
      const at = x.index + x[0].length - x[1]!.length;
      out.push({ way: (/^up$/i.test(x[1]!) ? flip : -flip) as 1 | -1, at, end: at + x[1]!.length, word: x[1]!, verb: true });
    }
  }
  for (const x of s.matchAll(/\b(?:(more|less) (expensive|costly|quickly|slowly|often|likely|popular|common|frequent(?:ly)?)|([a-z]+))\b/gi)) {
    let way: 1 | -1 | 0 | null = null;
    const w = x[0].toLowerCase();
    if (x[1]) {
      const k = /^more/i.test(x[1]) ? 1 : -1,
        slow = /slowly/i.test(x[2]!),
        quick = /quickly/i.test(x[2]!);
      if (/expensive|costly/i.test(x[2]!) && f.sort !== "cost") continue;
      way = (slow || quick ? (f.sort === "time" ? 1 : f.sort === "speed" ? -1 : 0) * (slow ? 1 : -1) * k : k) as 1 | -1 | 0;
    } else if (
      /^(?:more|less|fewer|higher|lower|bigger|smaller|greater|larger|better|worse|busier|likelier|commoner|quieter|fuller|rarer)$/.test(w) ||
      (FORMS.has(w) && !FORMS.get(w)!.est) ||
      (/er$/.test(w) && ofStem(f, w))
    )
      way = wayOf(f, w);
    const by = s.slice(0, x.index);
    if (way && !/\b(?:no|any)\s+$/i.test(by)) {
      const end = x.index + x[0].length,
        got =
          GOT.test(by) &&
          (!/^(?:more|less|fewer)$/i.test(w) ||
            /^\s+(?!many|very|any)[a-z]+(?:ed|ful|ous|ive|able|ible|ant|ent|ly|y|al|ic)\b/i.test(s.slice(end)) ||
            (f.stems ?? []).some((o) => s.slice(end).trimStart().toLowerCase().startsWith(o)) ||
            HELD.test(s.slice(end, end + 2)));
      out.push({ way, at: x.index, end, word: x[0], verb: got, ...(got ? { got } : {}) });
    }
  }
  const l = out
    .filter(
      (d) =>
        !(
          d.verb &&
          (idle(f, s, d.at, d.end) ||
            (/^(?:falls?|fell)$/i.test(d.word) && /\b(?:rain|snow|sleet|hail|lea(?:f|ves)|shadow|light)\s$/i.test(s.slice(0, d.at))) ||
            (/^falls?$/i.test(d.word) &&
              /\b(?:most|half|third|quarter|much|%) of (?:the |its |all )*(?:\u2460+|[a-z]+) $/i.test(s.slice(0, d.at)) &&
              /^\s+(?:from|between|in|on|within|during|before|after)\b/i.test(s.slice(d.end))))
        ),
    )
    .sort((a, b) => a.at - b.at || b.end - a.end)
    .filter((d, i, a) => !a.slice(0, i).some((e) => d.at < e.end));
  // Rain falls whether there is more of it or less, and "most of it falls from May" says where it sits.
  // The losing is what was measured: "lost more water" is the "more".
  // "Lost 18 ms" is slower, and "lost 18 seconds" off a mile is quicker.
  return l.filter(
    (d) => !(d.verb && f.sense && (f.shape === "dots" || d.way === f.sense)) && !(d.verb && f.sort === "time" && /^(?:lost|los|gain)/i.test(d.word)),
  );
}
