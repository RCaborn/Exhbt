import { wordsOf, type Word } from "./alike";
import { scaleOf, shortUnit } from "./measure";
import { book, isGap, normaliseUnit, squash } from "./num";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import { dirs, fieldOf, masked, mean, same, type Field } from "./said";
import { isSum } from "./stands";
import { cellNumbers, written, type Written } from "./written";

/**
 * A title can be true and still not be about the graph: "Inns per person fell" over lines that count the inns, or
 * two numbers from a table that wasn't copied. The picture has to show what its title says, so this finds what the
 * title is about when none of it is drawn. Anything it can't tell is left alone.
 */
export type Away = { /** For us. */ why: string; /** For the model. */ ask: string };

const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));
/** Every name on the graph, in one line. */
export const onIt = (p: Copied): string =>
  [
    p.measure,
    p.unit,
    p.tail,
    p.acrossName,
    p.acrossUnit,
    p.rowIs,
    p.rowsAre,
    p.limit?.name,
    p.limit?.text,
    ...p.across.map((a) => a.name),
    ...p.rows.map((r) => r.name),
  ]
    .filter(Boolean)
    .join(" ; ");

/** A part, or the parts the finding is about together, that come to about half of their whole. */
const halved = (p: Copied): boolean =>
  p.rows.some((r) => {
    const all = r.cells.reduce((n, c) => n + (c?.v ?? 0), 0),
      led = r.cells.reduce((n, c, j) => n + (p.lead?.includes(p.across[j]!.name) ? (c?.v ?? 0) : 0), 0);
    return all > 0 && [led, ...r.cells.map((c) => c?.v ?? 0)].some((v) => v / all >= 0.4 && v / all <= 0.6);
  });
export function elsewhere(p: Copied, text: string, paper?: Paper): Away | null {
  if (p.kind === "dates") return null;
  const f = fieldOf(p);
  if (!f) return null;
  const held = onIt(p),
    nums = written(text)
      .filter((w) => !(/^\d+$/.test(w.text) && w.v >= 1400 && w.v <= 2100))
      .map((w): Written => {
        const k = scaleOf(w.unit, p.unit);
        return k === 1 ? w : { ...w, v: w.v / k, dp: k > 1 ? w.dp + 3 : Math.max(0, w.dp - 3), ...(p.unit ? { unit: p.unit } : {}) };
      }),
    R = reckoner(p, held, /\b(?:together|combined|between them|in all|in total|added up)\b/i.test(text));
  const rate = perOf(text, held, p, paper);
  if (rate)
    return {
      why: `it says "${rate}", and the rows don't`,
      ask: `Your title says "${rate}", and the numbers in rows aren't. Copy the ones it is about, or change it.`,
    };
  // Two numbers side by side, and the graph holds neither. "At 20 to 22 °C" is one setting.
  const gone = new Set<string>(),
    bare = text.replace(/\([^()]*\)/g, (t) => " ".repeat(t.length)),
    after = (w: Written) => text.slice(w.end),
    before = (w: Written) => text.slice(0, w.at),
    here = (w: Written) => R.level(w) || R.worked(w, before(w), after(w)),
    own = (w: Written) => ownUnit(f, w, after(w));
  for (const [k, a] of nums.entries()) {
    const b = nums[k + 1],
      join = b ? bare.slice(a.end, b.at) : "";
    if (b && PAIR.test(join) && !(/\bto\s+$/.test(join) && AT.test(before(a)) && !own(b)) && !R.level(a) && !R.level(b)) {
      gone.add(a.text);
      gone.add(b.text);
    }
  }
  // "78%, up from 67%": two ends of one thing, and no row, column or average goes from the one to the other.
  for (const [k, a] of nums.entries()) {
    const b = nums[k + 1];
    if (!b || (p.kind !== "pairs" && p.kind !== "sides" && p.kind !== "lines") || !/\d/.test(a.text) || !/\d/.test(b.text)) continue;
    const join = bare.slice(a.end, b.at);
    if (
      ((/\b(?:up|down) from\s+$/.test(join) && !/[.;:]/.test(join)) || (/^[^.,;:]{0,24}\bto\s+$/.test(join) && CHANGED.test(before(a)))) &&
      R.level(a) &&
      R.level(b) &&
      !names2(p, a) &&
      !names2(p, b) &&
      !R.ends(a, b)
    ) {
      gone.add(a.text);
      gone.add(b.text);
    }
  }
  // One in the graph's own unit that its rows don't give, however they are worked. Or a reading in another unit, or a few numbers, and nothing drawn beside them.
  for (const w of nums) if (own(w) && !(LEVEL.test(before(w)) && w.unit === "%" ? R.level(w) : here(w))) gone.add(w.text);
  const free = nums.filter((w) => /\d/.test(w.text) && !SETTING.test(after(w)) && !along(p, w, after(w))),
    drawn = nums.some((w) => (/\d/.test(w.text) || own(w)) && (R.drawn(w) || R.worked(w, before(w), after(w))));
  if (!drawn)
    for (const w of free) {
      const by = before(w),
        sign = w.unit ?? /^\s?([A-Za-zµ°Ω]{1,4}\/[A-Za-zµ°Ω]{1,4}|bpm|mph|kph|rpm|dB)\b/.exec(after(w))?.[1];
      if (
        (free.length > 1 && !nums.some(here)) ||
        (sign && sign !== "%" && !own(w) && !R.level(w) && (GIVEN.test(by) || KEPT.test(by) || (/^£|^[$€]/.test(sign) && PAID.test(by)))) ||
        (sign === "%" && !own(w) && !here(w) && LEVEL.test(by) && !/^\s*(?:confidence|certain|humidity|significance)/i.test(after(w)))
      )
        gone.add(w.text);
    }
  // "Took 43 minutes", over what isn't a time.
  for (const w of nums)
    if (
      TOOK.test(before(w)) &&
      /^\s?(?:years?|months?|weeks?|days?|hours?|minutes?|mins?|seconds?|secs?|s|min|h)\b/i.test(`${w.unit ?? ""}${after(w)}`) &&
      !own(w) &&
      !R.level(w) &&
      !(f.unit && KINDS[0]!.test(f.unit)) &&
      !/\b(?:time|duration)\b/i.test(held)
    )
      gone.add(w.text);
  // "Cut span by three points": so many points, and the rows are nothing like that far apart.
  const pts =
      !f.unit || f.unit === "%"
        ? /\b(?:by|gained|lost|dropped|rose|fell|up|down)\s+(?:(?:about|only|just|nearly|over|almost)\s+)?((?:[a-z]+-)?[a-z]+|\d+(?:\.\d+)?)\s+(?:percentage\s+)?(?:points?|marks?)\b/i.exec(
            text,
          )
        : null,
    by = pts ? written(pts[1]!)[0] : undefined;
  if (by && !R.worked(by, "by ", " points") && !R.drawn(by)) gone.add(`${pts![1]} points`);
  // "Twice as distracted": nothing on the graph is twice anything else on it.
  const fold = !gone.size ? /\b(twice|double|half|three times|four times)\s+(?:as|the)\s+([a-z]+)/i.exec(text) : null,
    many = fold ? ({ twice: 2, double: 2, half: 2, "three times": 3, "four times": 4 } as Record<string, number>)[fold[1]!.toLowerCase()]! : 0;
  if (fold && !R.times(many) && !(p.kind === "whole" && many === 2 && /^half$/i.test(fold[1]!) && halved(p)))
    return {
      why: `nothing in the rows is ${fold[1]!.toLowerCase()} anything else`,
      ask: `Your title says "${squash(fold[0])}", and the numbers in rows don't give that. Copy the ones it is about, or change it.`,
    };
  if (gone.size) {
    const l = [...gone].slice(0, 3);
    return {
      why: `${list(l)} ${l.length > 1 ? "aren't" : "isn't"} on the graph`,
      ask: `Your title says ${list(l)}, and rows ${l.length > 1 ? "don't have them" : "doesn't have it"}. Copy the numbers it is about, or change it.`,
    };
  }
  if (
    p.kind !== "shares" &&
    f.unit !== "%" &&
    p.kind !== "dots" &&
    /\b(?:share|proportion|percentage) of\b/i.test(text) &&
    dirs(f, text).length &&
    !/\b(?:share|proportion|percent|per cent|%|rate)/i.test(held)
  )
    return {
      why: "it is about a share, and the rows aren't shares",
      ask: "Your title is about a share, and the numbers in rows aren't. Copy the ones it is about, or change it.",
    };
  const other = paper && !drawn ? another(f, text, p, paper) : null;
  return other
    ? {
        why: `it is about ${other}, which isn't on the graph`,
        ask: `Your title is about ${other}, which isn't in rows. Copy its numbers, or change your title.`,
      }
    : null;
}
const PAIR =
  /^\s*(?:[a-z%°£$€/²³]+\s+){0,2}?,?\s*(?:to|against|versus|vs\.?|up from|down from|compared with|instead of)\s+(?:(?:about|only|just|nearly|over|under|around)\s+)?$/i;
const CHANGED =
  /\b(?:rose|rises?|fell|falls?|grew|grows?|drop(?:ped|s)?|climb(?:ed|s)?|increased?|decreased?|improved?|went|jump(?:ed|s)?|slipped|up|down|cut|raised|lifted|moved)\b[^.;:]*\bfrom\s+(?:(?:about|only|just|nearly|over|under|around)\s+)?$/i;
/** The number is part of a name on the graph, or the limit: "from 2019 to 2024", "from 4 mm to 8 mm". */
const names2 = (p: Copied, w: Written): boolean =>
  p.limit?.v === Math.abs(w.v) ||
  [...p.across.map((a) => a.name), ...p.rows.map((r) => r.name)].some((n) =>
    [...n.matchAll(/\d[\d,]*(?:\.\d+)?/g)].some((m) => Number(m[0].replace(/,/g, "")) === Math.abs(w.v)),
  );
/** "Six weeks", "20-minute", "3rd": a number that says when or how long, or is part of a name. */
export const SETTING = /^(?:\s*-?\s*(?:years?|months?|weeks?|days?|hours?|hrs?|h|minutes?|mins?|seconds?|secs?|s)\b|-[a-z]|st\b|nd\b|rd\b|th\b)/i;
/** The words before a setting, and before a reading. */
const AT = /\b(?:at|in|between|over|with|for|under|of|aged?|about|around)\s+(?:about\s+)?$/i,
  GIVEN =
    /(?:\b(?:was|were|is|are|reached|hit|averaged|gave|to|by|lost|gained|rose|fell|only|just|about|nearly|near|peaked at|stayed at)\s+|[,;:]\s*)$/i;
/** The words before a level, and never before a change. */
const LEVEL =
  /\b(?:at|was|were|is|are|of|only|just|from|to|reached|hit|averaged|scored)\s+(?:(?:about|only|just|nearly|over|under|around|almost)\s+)*$/i;
const KEPT =
    /\b(?:stay(?:ed|s)?|was|were|is|are|kept|keeps?|remain(?:ed|s)?|reach(?:ed|es)?|went|got|rose|fell|held)\s+(?:just |well )?(?:above|below|over|under|at|around|near|between)\s+$/i,
  PAID = /\b(?:costs?|earn(?:ed|s)|made|raised|paid|spent|took|sold for|worth|charged)\s+(?:(?:about|only|just|nearly|over|under)\s+)?$/i;
const TOOK = /\b(?:took|takes|lasted|waited|needed)\s+(?:(?:about|only|just|nearly|over|under|around)\s+)?$/i;
/** On the scale along the bottom: "each 10 °C" over temperatures. */
export const along = (p: Copied, w: Written, after: string): boolean => {
  const u = p.acrossUnit,
    sign = w.unit ?? /^\s?(%|°[CF]?|[A-Za-z/]+)/.exec(after)?.[1];
  return !!u && !!sign && [u, shortUnit(u)!].some((x) => normaliseUnit(sign) === normaliseUnit(x));
};

/* ---------------- a rate over what isn't one ---------------- */

const PEOPLE = "person|people|head|heads|capita|population|inhabitants?|residents?";
const OTHER: Record<string, string> = book({
  person: PEOPLE,
  head: PEOPLE,
  capita: PEOPLE,
  hour: "hours?|hourly|hrs?|h|mph|kph",
  day: "days?|daily|d",
  week: "weeks?|weekly|wk",
  month: "months?|monthly",
  year: "years?|yearly|annual(?:ly)?|annum|pa|yr",
  second: "seconds?|secs?|s",
  minute: "minutes?|mins?|min",
  metre: "metres?|m",
  kilogram: "kg|kilograms?",
});
/** "per person" in the title, when nothing on the graph and nothing over the numbers in their table says so. */
function perOf(text: string, held: string, p: Copied, paper?: Paper): string | null {
  const m = /\bper\s+(?!cent\b|se\b|annum\b)([a-z]{3,})\b|\ba head\b/i.exec(text);
  if (!m) return null;
  const n = (m[1] ?? "head").toLowerCase().replace(/s$/, ""),
    is = new RegExp(`(?:^|[^a-z])(?:${OTHER[n] ?? `${n}[a-z]*`})(?![a-z])`, "i");
  if (is.test(held)) return null;
  // The measure may have been cut short: the heading, the table's name or the sentence may say it.
  for (const c of p.rows.flatMap((r) => r.cells)) {
    const at = c?.place;
    if (!at) continue;
    if (at.quote && is.test(at.quote)) return null;
    const g = paper?.grids.find((x) => x.from.file === at.file && x.from.part === at.part && at.row !== undefined && x.at.includes(at.row));
    if (
      g &&
      (is.test(`${g.name} ${g.caption ?? ""}`) ||
        g.cells.slice(0, 4).some((r) => is.test(r[(at.col ?? 1) - 1] ?? "")) ||
        is.test(g.cells[g.at.indexOf(at.row!)]?.[0] ?? ""))
    )
      return null;
  }
  return squash(m[0]).toLowerCase();
}

/* ---------------- numbers the rows give ---------------- */

/** Whether a number in the words is on the graph: drawn or named, or worked out from what is drawn. */
export function reckoner(
  p: Copied,
  held: string,
  sums: boolean,
): {
  /** A reading, a share, a total, the limit. */ drawn: (w: Written) => boolean;
  /** That, or a number in a name. */ level: (w: Written) => boolean;
  worked: (w: Written, before: string, after: string) => boolean;
  /** Something on it is that many times something else, more or less. */ times: (n: number) => boolean;
  /** One row or column holds them both, or one average or total of each column. */ ends: (a: Written, b: Written) => boolean;
} {
  const rows = p.rows.map((r) => r.cells.map((c) => (c ? c.v : null))),
    wide = Math.max(...rows.map((r) => r.length)),
    cols = Array.from({ length: wide }, (_, j) => rows.map((r) => r[j] ?? null)),
    names = new Set([...held.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, "")))),
    mid = (l: number[]) => {
      const s = [...l].sort((a, b) => a - b),
        k = s.length >> 1;
      return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
    };
  const real = (l: (number | null)[]) => l.filter((x): x is number => x !== null),
    all = [...(p.kind === "cloud" ? [] : rows), ...cols].map(real).filter((l) => l.length),
    level: number[] = [...all.flat()],
    counts = [p.rows.length, wide],
    gap: number[] = [],
    pct: number[] = [],
    ratio: number[] = [];
  if (p.limit) level.push(p.limit.v);
  if (p.kind === "shares")
    for (const [a, b] of rows)
      if (a !== null && a !== undefined && b) {
        level.push((100 * a) / b, 100 - (100 * a) / b, b - a);
      }
  for (const l of [...all, ...(p.kind === "cloud" ? [] : [all.flat()])])
    if (l.length > 1)
      level.push(
        l.reduce((a, b) => a + b, 0),
        mean(l)!,
        mid(l),
      );
  const two = (a: number, b: number) => {
    gap.push(b - a);
    if (a) {
      pct.push((100 * (b - a)) / a, (100 * b) / a);
      ratio.push(b / a);
    }
    if (b) {
      pct.push((100 * (a - b)) / b, (100 * a) / b);
      ratio.push(a / b);
    }
  };
  for (const l of all) if (l.length <= 40) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) two(l[i]!, l[j]!);
  if (sums && p.kind !== "cloud")
    for (const l of cols.map(real)) if (l.length <= 40) l.forEach((a, i) => l.slice(i + 1).forEach((b) => level.push(a + b)));
  // How far each is from the line on the graph.
  if (p.limit?.on === "values") for (const v of all.flat()) gap.push(v - p.limit.v);
  // What each row changed by, on average, and what they all changed by together.
  const ends =
    p.kind === "cloud" || wide < 2
      ? []
      : rows.flatMap((r): [number, number][] => {
          const l = real(r);
          return l.length > 1 && r[0] !== null ? [[r[0]!, l.at(-1)!]] : [];
        });
  if (ends.length > 1) {
    const d = ends.map(([a, b]) => b - a),
      q = ends.flatMap(([a, b]) => (a ? [(100 * (b - a)) / a] : []));
    gap.push(mean(d)!, mid(d));
    if (q.length) pct.push(mean(q)!, mid(q));
    two(
      ends.reduce((n, e) => n + e[0], 0),
      ends.reduce((n, e) => n + e[1], 0),
    );
    two(mid(ends.map((e) => e[0])), mid(ends.map((e) => e[1])));
  }
  // "About two minutes" and "nearly 400" are said of numbers close by.
  const is = (l: number[], w: Written) =>
    l.some((v) => {
      const x = Math.abs(v),
        y = Math.abs(w.v);
      return (
        (Math.abs(x - y) <= 0.5 * 10 ** -w.dp + 1e-9 && (w.dp > 0 || y >= 10 || Math.abs(x - y) < 1e-9 || w.text.search(/\d/) < 0)) ||
        (y >= 100 && y % 10 === 0 && Math.abs(x - y) <= 0.05 * y)
      );
    });
  const stats = [mean, mid, (l: number[]) => l.reduce((a, b) => a + b, 0)].map((of) =>
    cols
      .map(real)
      .filter((l) => l.length > 1)
      .map((l) => of(l)!),
  );
  return {
    ends: (a, b) => [...rows, ...cols].map(real).some((l) => is(l, a) && is(l, b)) || stats.some((l) => is(l, a) && is(l, b)),
    drawn: (w) => !foreign(p, w) && is(level, w),
    level: (w) => names.has(Math.abs(w.v)) || (!foreign(p, w) && (is(counts, w) || is(level, w))),
    times: (n) => ratio.some((x) => x > n * 0.75 && x < n * 1.35) || pct.some((x) => x / 100 > n * 0.75 && x / 100 < n * 1.35),
    worked: (w, before, after) => {
      const p1 = /%$/.test(w.text) || /^\s?(?:%|per ?cent|percentage)/i.test(after);
      return p1
        ? is(pct, w) || is(gap, w)
        : /^\s*(?:times|x\b|×|-?fold)/i.test(after)
          ? is(ratio, w)
          : is(gap, w) &&
            (/\b(?:by|gap|difference|apart|within|only|another|extra|up|down|about|nearly|over|under|lost|gained|rose|fell|grew|saved|dropped|cut|shrank|added?|adds)\s+[£$€]?$/i.test(
              before,
            ) ||
              /^\s*[a-z%°£$€/²³]*\s*(?:[a-z]+\s+)?(?:more|less|fewer|higher|lower|apart|extra|ahead|behind|gap|difference|[a-z]{2,}er)\b/i.test(
                after,
              ) ||
              w.text.search(/\d/) < 0);
    },
  };
}
/** Kinds of unit that can be turned into one another. */
const KINDS = [
  /^(?:ms|µs|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?|years?)\b/i,
  /^(?:£|p\b|pence|pounds?)/i,
  /^(?:mm|cm|m|km|miles?|metres?)\b/i,
  /^(?:mg|g|kg|grams?|kilos?)\b/i,
  /^(?:ml|l|litres?)\b/i,
];
/** A number in a unit that can't be the graph's: 75 mm over strengths in N/mm². */
function foreign(p: Copied, w: Written): boolean {
  const mine = p.unit ?? p.tail;
  if (!w.unit || !mine || p.kind === "shares" || p.kind === "cloud" || w.unit === "%") return false;
  if (normaliseUnit(w.unit) === normaliseUnit(mine) || squash(mine).toLowerCase().startsWith(w.unit.toLowerCase())) return false;
  const k = KINDS.find((r) => r.test(w.unit!));
  return !(k && k.test(mine));
}
/** The number says the graph's own unit, or is followed by what the graph counts. */
export function ownUnit(f: Field, w: Written, after: string): boolean {
  const next = wordsOf(after.slice(0, 30))[0],
    sign = w.unit ?? /^\s?(%|°[CF]?)/.exec(after)?.[1];
  if (sign) return !!f.unit && normaliseUnit(sign) === normaliseUnit(f.unit);
  if (!next || /^\s*[-,;.:]/.test(after) || !/^\s/.test(after)) return false;
  return f.unit
    ? normaliseUnit(next.w) === normaliseUnit(f.unit)
    : /^\s+[a-z]/i.test(after) &&
        !next.small &&
        next.n === undefined &&
        wordsOf(f.p.measure.split(/,|\bper\b|\bin\b|\bby\b/)[0]!).some((x) => !x.small && same(x, next));
}

/* ---------------- another thing altogether ---------------- */

const DULL =
  /^(?:mean|average|median|total|number|count|rate|share|percentage|figure|change|amount|level|date|time|day|week|month|year|name|note|notes|group|type|kind|site|code|other|value|result|row|col|column|all|both|first|second|last|new|old|high|low|min|max|before|after)s?$/;
/** "Rounder" and "roundness". */
const akin = (a: Word, b: Word): boolean => {
  if (same(a, b)) return true;
  let k = 0;
  while (k < Math.min(a.w.length, b.w.length) && a.w[k] === b.w[k]) k++;
  return k >= 5;
};
/** The heading over other numbers that a title names in full, when it names nothing that was measured here. */
function another(f: Field, text: string, p: Copied, paper: Paper): string | null {
  const m = masked(f, text),
    nouns = (x: string) => wordsOf(x).filter((w) => !w.small && w.n === undefined),
    /* "Printed across the load" and "under load" say how it was done, and no more: the heading "load" isn't what such a title is about. */ t = nouns(
      m.s.replace(/[\u2460\u2461]+/g, " ").replace(/\b(?:across|along|against|under|through)\s+(?:the\s+|its\s+|a\s+)?[a-z]+/gi, " "),
    ),
    mine = (w: Word) => f.known.some((k) => akin(k, w)) || nouns(p.limit?.name ?? "").some((k) => akin(k, w));
  // The words of the measure itself, and those for its kind: "wait" for a time.
  const own = nouns(`${p.measure} ${p.tail ?? ""}`)
    .concat(f.subj.filter((k) => !nouns([p.rowIs, p.rowsAre, ...f.rows].join(" ")).some((r) => same(r, k))))
    .filter((w) => !DULL.test(w.w));
  if (nouns(text).some((w) => own.some((k) => akin(k, w)))) return null;
  const here = drawnUnder(p, paper);
  for (const h of measures(paper)) {
    const l = wordsOf(h).filter((w) => !w.small && w.n === undefined && !DULL.test(w.w));
    if (
      l.length &&
      !here.has(h.toLowerCase()) &&
      !(l.length === 1 && VERB.test(l[0]!.w)) &&
      !l.some(mine) &&
      l.every((w) => t.some((x) => same(x, w)))
    )
      return h;
  }
  return null;
}
/** A heading that is a word for doing: "Made", "Sold", "Entered". In a title it says what somebody did. */
const VERB =
  /ed$|^(?:made|sold|left|spent|taken|took|won|lost|open|read|run|ran|cut|set|put|paid|gone|held|kept|grown|built|bought|brought|caught|found|given|gave|hit|met|seen|sent|shown|worn|eaten|drunk|driven|begun|done|played|plays|goes|in|out)$/;
/** What stands over the drawn numbers in their table, and before them in their line. */
function drawnUnder(p: Copied, paper: Paper): Set<string> {
  const out = new Set<string>(),
    put = (c?: string) => {
      if (c) out.add(clean(c).toLowerCase());
    };
  for (const c of p.rows.flatMap((r) => r.cells)) {
    const at = c?.place;
    if (!at || at.row === undefined) continue;
    const g = paper.grids.find((x) => x.from.file === at.file && x.from.part === at.part && x.at.includes(at.row!));
    if (!g) continue;
    const r = g.at.indexOf(at.row),
      j = (at.col ?? 1) - 1;
    for (const l of g.cells.slice(0, Math.min(r, 4))) put(l[j]);
    for (const x of g.cells[r]!.slice(0, j)) put(x);
  }
  return out;
}
const clean = (c: string): string =>
  squash(c)
    .replace(/\s*\([^)]*\)$/, "")
    .replace(/,\s*[^,]{1,8}$/, "");
const made = new WeakMap<Paper, string[]>();
/** What heads each column of numbers, or stands before each line of them. */
function measures(paper: Paper): string[] {
  const had = made.get(paper);
  if (had) return had;
  const out = new Set<string>(),
    is = (g: Paper["grids"][number], c: string) => !isGap(c) && cellNumbers(c, g.comma).length > 0 && !/[A-Za-z]{4}/.test(c),
    put = (c: string) => {
      const n = clean(c);
      if (n.length > 2 && n.length < 40 && /[A-Za-z]{3}/.test(n) && !isSum([n])) out.add(n);
    };
  for (const g of [...paper.grids, ...paper.long]) {
    const wide = Math.max(0, ...g.cells.map((r) => r.length));
    for (let j = 0; j < wide; j++) {
      const col = g.cells.map((r) => r[j] ?? ""),
        first = col.findIndex((c) => is(g, c));
      if (first > 0 && col.slice(first).filter((c) => is(g, c)).length > 1) for (const c of col.slice(Math.max(0, first - 2), first)) if (c) put(c);
    }
    for (const r of g.cells) {
      const k = r.findIndex((c) => is(g, c));
      if (k > 0 && r.slice(k).filter((c) => is(g, c)).length > 1) put(r[k - 1]!);
    }
  }
  const l = [...out];
  made.set(paper, l);
  return l;
}
