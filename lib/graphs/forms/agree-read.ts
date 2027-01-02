import { cap, colOf, has, kept, low, mean, sayCol, squash } from "./kit";
import { fitLine, normaliseUnit, plainName } from "../num";
import { written } from "../written";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finding two ways of measuring one thing: an app and a goniometer, two markers, a model and what was measured, one tool used twice. Two columns side by
 * side, or a long table with the method in a column. Before and after, two groups and two different things are none of these, so the headings alone settle
 * it only for raters and for a model beside what was measured. Everything else needs the write-up to say that the two were set against each other.
 */
export type Kind = "two" | "raters" | "model" | "normal";
export type Pair = {
  kind: Kind;
  /** The columns: `was` is taken away from `now`. In a long table `by` sorts the readings of `v` into the two. `left` is what is left over, where a file gives that and the prediction. */
  parts: Record<string, string>;
  /** What each way is called: "goniometer", "the phone app" in a sentence. */
  a: string;
  b: string;
  theA: string;
  theB: string;
  names: (string | null)[];
  A: (number | null)[];
  B: (number | null)[];
  unit?: string;
  dp: number;
  /** How far apart is too far, by the write-up, and what it calls that. */
  far?: number;
  farSaid?: string;
};

const RATER =
    /\b(?:rater|marker|coder|observer|examiner|judge|assessor|reviewer|grader|scorer|annotator|teacher|tutor|peer|self|clinician|listener|radiologist|pathologist|umpire|referee)s?\b/i,
  MODEL = /\b(?:predict\w*|pred|fitted|fit|modell?(?:ed)?|simulat\w*|forecast\w*|expected|calculated|computed|theor\w+|yhat|y hat)\b/i,
  TRUE = /\b(?:actual\w*|measured|observed|obs|true|real|reference|known|recorded|surveyed|experiment\w*|test(?:ed)?|weighed)\b/i,
  LEFT = /^\.?(?:resid(?:ual)?s?|errors?|left over)\b(?! ?bar)/i;
/** One thing at two times, two groups, two ends of a range: apart, but never two ways of measuring. */
const STATE =
  /\b(?:before|after|pre|post|baseline|follow ?up|week|day|month|year|start|end|begin\w*|final|initial|opening|closing|open|close|control|treat\w*|treated|untreated|left|right|min(?:imum)?|max(?:imum)?|lowest|highest|low|high|home|away|budget\w*|planned|target|limit|lower|upper|male|female|men|women|boys|girls|summer|winter|spring|autumn|am|pm|morning|evening|day ?time|night|\d{4}|se|sd|sem|ci|mean|median|rank|age|total|count|number|n|each|cost|price)\b/i;
/** The method of agreement by its own name: enough wherever it stands in a write-up. */
const SURE = /\blimits? of agreement\b|\bbland\b.{0,3}\baltman\b|\binterchang(?:e)?ab\w+/i;
/** Words that set two ways of measuring against each other. Common ones ("not every study agrees", "the brief agreed"), so they count only in a sentence that names both. */
const AGREES =
  /\b(?:dis)?agree(?:ment|d|s)?\b(?! (?:to|that|with the statement))|\b(?:in place of|instead of|replace[sd]?|stand in for|substitute for|as good as|as accurate|(?:in)?accura\w+|calibrat\w+|validat\w+|over-?read\w*|under-?read\w*|over-?estimat\w+|under-?estimat\w+|how far (?:apart|out|off))\b|\bread(?:s|ing|ings)?\b.{0,40}\b(?:higher|lower|high|low|over|under)\b|\b(?:two|both|either) (?:methods?|instruments?|devices?|readings|sensors?|tools?|meters?|techniques?|apps?|machines?)\b|\b(?:same|repeat\w*) (?:leg|knee|sample|person|thing|patient|item|script|object|specimen|day)\b.{0,40}\b(?:both|twice|two)\b|\breliab\w+|\brepeatab\w+/i;
/** An experiment with conditions, or models tried against each other: the two differ because something was changed, so neither is a reading of the other. */
const TRIED =
  /\b(?:within|between)[ -](?:subjects?|participants?)\b|\brepeated measures\b|\bcounter-?balanc\w+|\bindependent (?:variable|groups)\b|\b(?:both|two|each|either|first|second|other) conditions?\b|\bcross-?validat\w+|\bplacebo\b|\bhypothes[ie]s\w*/i;
/** Whether a write-up sets these two against each other as readings of one thing. */
const setAgainst = (text: string, a: string, b: string): boolean =>
  speaks(text, a) &&
  speaks(text, b) &&
  (SURE.test(text) || (!TRIED.test(text) && text.split(/(?<=[.!?])\s+|\n\s*\n/).some((q) => AGREES.test(q) && speaks(q, a) && speaks(q, b))));
/** The same heading twice, or run on with numbers: a second block of a sheet, one heading merged over many columns, or a sum done again. "Reading 1" and "Reading 2" are two readings, unless a plain "Reading" stands beside them. */
const again = (a: string, b: string, all: readonly string[]): boolean => {
  const bare = (s: string) => low(s).replace(/(?:[\s._]*\(?\d+\)?)+$/, ""),
    one = (s: string) => /^\D*\d+\)?$/.test(s);
  return bare(a) === bare(b) && !(one(a) && one(b) && !all.some((n) => low(n) === bare(a)));
};
const SOLID =
  /\b(?:gold|reference|standard|lab(?:oratory)?|manual\w*|clinic\w*|true|actual|measured|observed|goniometer|tape|ruler|scales?|titration|thermometer|caliper|callipers?|calipers?|surveyed|official|certified|hand)\b/i;

const words = (s: string): string[] =>
    squash(s.replace(/[_.()/,-]+/g, " "))
      .split(" ")
      .filter(Boolean),
  esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** What tells two headings apart: "goniometer" and "phone app" out of "goniometer_deg" and "phone_app_deg". Both whole where one of them would be left with nothing, or only a number. */
function apart(a: string, b: string): [string, string, boolean] {
  const A = words(a),
    B = words(b),
    own = (l: string[], o: string[]) => l.filter((w) => !o.some((q) => q.toLowerCase() === w.toLowerCase())),
    p = own(A, B).join(" "),
    q = own(B, A).join(" "),
    shares = own(A, B).length < A.length;
  return p && q && /[a-z]{2}/i.test(p) && /[a-z]{2}/i.test(q) ? [p, q, shares] : [A.join(" "), B.join(" "), shares];
}
/** With "the" before it where the write-up says it so: "the app", and "Strava". */
export const inSentence = (name: string, text: string): string => {
  const n = low(name),
    last = n.split(" ").at(-1)!;
  return /^(?:the|a|my|our)\b/i.test(n) || /\d$/.test(n)
    ? n
    : new RegExp(`\\b(?:the|a|an)\\s+(?:[\\w-]+\\s+)?${esc(last)}\\b`, "i").test(text)
      ? `the ${n}`
      : n;
};

type Side = { name: string; v: (number | null)[]; unit?: string; dp: number };
const side = (c: Col, rows: readonly number[], name: string): Side => ({
  name,
  v: rows.map((i) => (has(c, i) ? c.num![i]! : null)),
  dp: c.dp,
  ...(c.unit ? { unit: c.unit } : {}),
});
const both = (a: Side, b: Side): [number, number][] =>
    a.v.flatMap((v, i) => (v !== null && b.v[i] !== null ? [[v, b.v[i]!] as [number, number]] : [])),
  sd = (v: number[]) => {
    const m = mean(v);
    return Math.sqrt(v.reduce((n, x) => n + (x - m) ** 2, 0) / Math.max(1, v.length - 1));
  };
export const FEWEST = 8;
/** Whether the numbers could be one thing measured twice: they rise together, and one lies about where the other does. */
function alike(a: Side, b: Side, least: number): boolean {
  const p = both(a, b);
  if (p.length < FEWEST) return false;
  const x = p.map((q) => q[0]),
    y = p.map((q) => q[1]),
    s = Math.max(sd(x), sd(y)),
    r = fitLine(x, y)?.r ?? 0;
  return s > 0 && r >= least && Math.abs(mean(x) - mean(y)) <= 1.6 * s && Math.min(sd(x), sd(y)) > 0.25 * s;
}
const sameUnit = (a?: string, b?: string): boolean => (a && b ? normaliseUnit(a) === normaliseUnit(b) : !a && !b);
const speaks = (text: string, name: string): boolean =>
  words(name)
    .filter((w) => w.length > 2 && !/^(?:the|with|from|and)$/i.test(w))
    .some((w) => new RegExp(`\\b${esc(w.replace(/(?:s|ed|ing)$/i, ""))}`, "i").test(text));

/** The limits a table's own two columns give: 1.96 standard deviations either side of the average difference. */
export const limits = (d: readonly number[]): { mid: number; lo: number; hi: number; sd: number } => {
  const m = d.length ? mean([...d]) : 0,
    s = d.length > 1 ? sd([...d]) : 0;
  return { mid: m, lo: m - 1.96 * s, hi: m + 1.96 * s, sd: s };
};
const WAY =
  /\b(?:higher|lower|over|under|above|below|more|less|longer|shorter|heavier|lighter|faster|slower|warmer|cooler|hotter|colder|too (?:high|low)|over-?\w+|under-?\w+|harsher|kinder|stricter|generous\w*|bigger|smaller|larger|greater)\b/i;
/** Whether the second was taken from the first, by the write-up: its own limits with their signs, or the one it says read higher or lower. Null where it doesn't say. */
function turnedRound(a: Side, b: Side, na: string, nb: string, text: string): boolean | null {
  const L = limits(both(a, b).map(([x, y]) => y - x)),
    W = written(text).map((w) => ({ v: w.v, step: 10 ** -(/\.(\d+)/.exec(text.slice(w.at, w.end))?.[1]?.length ?? 0) })),
    there = (v: number) => W.some((w) => Math.abs(w.v - v) <= w.step * 0.51),
    on = there(L.lo) && there(L.hi),
    off = there(-L.hi) && there(-L.lo);
  if (on !== off) return off;
  const last = (n: string) =>
      words(n)
        .filter((w) => w.length > 1)
        .map((w) => esc(w))
        .join("|"),
    A = new RegExp(`\\b(?:${last(na)})\\b`, "i"),
    B = new RegExp(`\\b(?:${last(nb)})\\b`, "i");
  for (const q of text.split(/(?<=[.!?])\s+/)) {
    const w = WAY.exec(q);
    if (!w) continue;
    const pa = A.exec(q.slice(0, w.index)),
      pb = B.exec(q.slice(0, w.index));
    if (!pa !== !pb) return !!pa;
  }
  return null;
}

/** Whether the write-up gives limits of agreement and none of them is these two columns' own: they are of two gauges, and the table holds each diver's age and lunch. */
function ofOthers(a: Side, b: Side, text: string): boolean {
  const L = limits(both(a, b).map(([x, y]) => y - x)),
    said = text
      .split(/(?<=[.!?])\s+/)
      .filter((q) => /\blimits? of agreement\b/i.test(q))
      // "Three weighings on each" is in the same sentence and no limit: they come as a pair, from one to the other.
      .flatMap((q) =>
        [...q.matchAll(/(\d+(?:\.\d+)?) ?[^\s\d]{0,8} (?:to|and) (?:[^\s\d.]|minus |plus )?(\d+(?:\.\d+)?)/gi)].flatMap((m) => [m[1]!, m[2]!]),
      )
      .map((w) => ({ v: Number(w), step: 10 ** -(w.split(".")[1]?.length ?? 0) }));
  return (
    said.length > 0 &&
    !said.some((w) => [L.lo, L.hi, L.mid, 1.96 * L.sd].some((v) => Math.abs(Math.abs(v) - w.v) <= Math.max(w.step * 0.51, 0.05 * L.sd)))
  );
}

const MATTERS =
  /\b(?:worth (?:acting|worrying)|accept\w*|toler\w+|clinical\w*|meaningful|matters?|allow\w*|threshold|cut-?off|too far|limit|no more than|within|good enough|close enough|counts? as|important|agreed (?:that|range)|moderat\w+)\b/i;
/** How far apart is too far: a number the write-up gives in the readings' own unit, in a sentence that says it matters. One whose count of readings beyond it is in the write-up too is sure. */
function tooFar(p: Pick<Pair, "A" | "B" | "unit">, text: string): { far: number; said: string } | null {
  const D = p.A.flatMap((a, i) => (a !== null && p.B[i] !== null ? [Math.abs(p.B[i]! - a)] : [])),
    most = Math.max(...D),
    n = D.length,
    L = limits(p.A.flatMap((a, i) => (a !== null && p.B[i] !== null ? [p.B[i]! - a] : [])));
  let best: { far: number; said: string; sure: number } | null = null;
  for (const q of text.split(/(?<=[.!?])\s+(?=[A-Z\d])/))
    for (const w of written(q)) {
      if (
        w.v <= 0 ||
        w.v >= most ||
        w.v < most / 60 ||
        (w.unit ? !p.unit || normaliseUnit(w.unit) !== normaliseUnit(p.unit) : !!p.unit && !/^\s*(?:degrees?|marks?|points?)/i.test(q.slice(w.end)))
      )
        continue;
      if ([L.mid, L.lo, L.hi].some((v) => Math.abs(Math.abs(v) - w.v) < 0.06 * Math.max(1, Math.abs(v)))) continue;
      const over = D.filter((d) => d > w.v + 1e-9).length,
        counted = [over, n - over].some((k) => new RegExp(`\\b${k} (?:of|out of) (?:the )?${n}\\b`).test(text)),
        why = MATTERS.test(q) && !/\bagreement\b/i.test(q),
        sure = (counted ? 2 : 0) + (why ? 1 : 0) - (/\b(?:sd|deviation|average|mean)\b/i.test(q) ? 1 : 0);
      if (sure < 1 || (best && best.sure >= sure)) continue;
      const said =
        /\bworth (?:acting on|worrying about)\b/i.exec(q)?.[0].toLowerCase() ??
        (/\bclinical\w*/i.test(q)
          ? "matters in the clinic"
          : /\b(?:accept|toler|allow|within|no more than|good enough|close enough)/i.test(q)
            ? "what is allowed"
            : "too far apart");
      best = { far: w.v, said, sure };
    }
  return best;
}

/** The two as they are taken: which from which, what each is called, and what is too far. */
function settled(
  t: Table,
  m: Material,
  kind: Kind,
  parts: { was: string; now: string } & Record<string, string>,
  a: Side,
  b: Side,
  names: (string | null)[],
): Pair {
  // A model is always taken as it is spoken of, too high or too low, so what was measured is taken from it.
  const text = m.wrote ?? m.text,
    round = kind === "model" ? !MODEL.test(b.name) : turnedRound(a, b, a.name, b.name, text),
    solid = [SOLID.test(a.name), SOLID.test(b.name)],
    flip = round ?? (solid[1]! && !solid[0]),
    [p, q] = flip ? [b, a] : [a, b],
    unit = a.unit ?? b.unit;
  const out: Pair = {
      kind,
      parts: { ...parts, was: flip ? parts.now : parts.was, now: flip ? parts.was : parts.now },
      a: cap(p.name),
      b: cap(q.name),
      theA: inSentence(p.name, text),
      theB:
        kind === "model"
          ? /\bforecast/i.test(q.name)
            ? "the forecast"
            : /\b(?:calculated|computed|theor)/i.test(q.name)
              ? "the calculation"
              : "the model"
          : inSentence(q.name, text),
      names,
      A: p.v,
      B: q.v,
      dp: Math.max(a.dp, b.dp),
      ...(unit ? { unit } : {}),
    },
    f = tooFar(out, text);
  return f ? { ...out, far: f.far, farSaid: f.said } : out;
}
const idOf = (t: Table): Col | undefined =>
  t.cols.find((c) => !c.made && !c.num && c.type === "label" && new Set(c.raw).size >= c.raw.length * 0.9) ??
  t.cols.find(
    (c) =>
      !c.made &&
      (c.type === "order" || c.type === "label") &&
      new Set(c.raw).size === c.raw.length &&
      !/\b(?:deg|kg|mm|cm|score|mark|reading)\b/i.test(c.name),
  );

export function find(t: Table, m: Material): Pair[] {
  if (t.n < FEWEST) return [];
  const text = m.wrote ?? m.text,
    rows = kept(t),
    id = idOf(t),
    nums = t.cols.filter((c) => !c.made && !!c.num && !c.levels && c.type !== "date" && c !== id && !c.errorOf),
    names = rows.map((i) => (id ? squash(id.raw[i] ?? "") || null : null)),
    said = (c: Col) => plainName(sayCol(t, c.name)).replace(/^\W+/, ""),
    heads = nums.map(said),
    out: { p: Pair; n: number }[] = [];
  // What is left over is given: the prediction and it make what was measured.
  const L = nums.find((c) => LEFT.test(said(c))),
    F = L && nums.find((c) => c !== L && MODEL.test(said(c)));
  if (L && F && !nums.some((c) => c !== L && c !== F && TRUE.test(said(c)))) {
    const f = side(F, rows, said(F)),
      l = side(L, rows, "measured"),
      now: Side = { ...f, name: "measured", v: f.v.map((v, i) => (v === null || l.v[i] === null ? null : v + l.v[i]!)), dp: Math.max(f.dp, l.dp) };
    if (both(f, now).length >= FEWEST)
      out.push({
        n: 3,
        p: { ...settled(t, m, "model", { was: F.name, now: F.name, left: L.name, ...(id ? { name: id.name } : {}) }, f, now, names) },
      });
  }
  for (let i = 0; i < nums.length; i++)
    for (let j = i + 1; j < nums.length; j++) {
      const c = nums[i]!,
        d = nums[j]!,
        [na, nb, shares] = apart(said(c), said(d)),
        a = side(c, rows, na),
        b = side(d, rows, nb);
      if (!sameUnit(c.unit, d.unit) || again(said(c), said(d), heads) || LEFT.test(said(c)) || LEFT.test(said(d))) continue;
      const model = MODEL.test(said(c)) !== MODEL.test(said(d)) && (TRUE.test(said(c)) || TRUE.test(said(d)) || shares),
        raters = RATER.test(said(c)) && RATER.test(said(d));
      if (!t.ways && !model && !raters && (STATE.test(na) || STATE.test(nb))) continue;
      // "Limits of agreement" are only ever between two ways of measuring one thing, so where a table has two numbers and no more they are those, whatever heads them.
      const told = t.ways || (SURE.test(text) && nums.length === 2) || (setAgainst(text, na, nb) && (!!c.unit || shares || nums.length === 2)),
        kind: Kind = model ? "model" : raters ? "raters" : "two";
      if ((!model && !raters && !told) || !alike(a, b, model || raters ? 0.2 : 0.45)) continue;
      if (kind === "two" && ofOthers(a, b, text)) continue;
      out.push({
        n: (told ? 2 : 0) + (model || raters ? 1 : 0),
        p: settled(t, m, kind, { was: c.name, now: d.name, ...(id ? { name: id.name } : {}) }, a, b, names),
      });
    }
  if (!out.length) {
    const q = spread(t, m, nums, rows, id, text);
    if (q) out.push({ n: 1, p: q });
  }
  if (!out.length) {
    const l = long(t, m, text);
    if (l) out.push({ n: 1, p: l });
  }
  return out
    .sort((x, y) => y.n - x.n)
    .map((q) => q.p)
    .slice(0, 2);
}
/** Where a normal spread would put a share `p` of the readings, in standard deviations from the middle (Acklam's approximation, right to a billionth). */
export function normalAt(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
    b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
    c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
    d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425 || p > 0.97575) {
    const q = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p))),
      v = (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
    return p < 0.5 ? v : -v;
  }
  const q = p - 0.5,
    r = q * q;
  return (
    ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) /
    (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1)
  );
}
const QQ = /\bQ\s?[-\u2013]?\s?Q\b|\bquantile[\s-]quantile\b|\bnormal (?:probability|quantile) plots?\b|\bdetrended\b/i,
  NORMAL = /\bnormally distributed\b|\bnormal(?:ity)? (?:distribution|curve|spread|test)\b|\bnormality\b|\bShapiro\b/i,
  THEORY = /\b(?:theor\w*|normal|expected) (?:quantiles?|z|scores?)\b|^\.?qq ?(?:x|theor\w*)|^z ?scores? expected\b/i,
  SAMPLE = /\b(?:sample|observed|ordered|data) (?:quantiles?|values?|scores?)\b/i;
/** Readings against where a normal spread would put them: a file with both, or one column of readings in a write-up that looks at them so. */
function spread(t: Table, m: Material, nums: Col[], rows: readonly number[], id: Col | undefined, text: string): Pair | null {
  const said = (c: Col) => plainName(sayCol(t, c.name)).replace(/^\W+/, ""),
    X = nums.find((c) => THEORY.test(said(c)) || THEORY.test(c.name)),
    Y = X && nums.find((c) => c !== X && (SAMPLE.test(said(c)) || nums.length === 2)),
    plot = QQ.test(text),
    pool = nums.filter((c) => c !== X);
  if (X ? !Y : !plot && !(NORMAL.test(text) && nums.length === 1 && t.cols.filter((c) => !c.made).length <= 2)) return null;
  // The readings the write-up looks at so: the only ones, or those it names in the same sentence.
  const near = pool.filter((c) => text.split(/(?<=[.!?])\s+/).some((q) => (QQ.test(q) || NORMAL.test(q)) && speaks(q, said(c)))),
    c = Y ?? (pool.length === 1 ? pool[0]! : near.length === 1 ? near[0]! : null);
  if (!c) return null;
  const got = rows
      .filter((i) => has(c, i))
      .map((i) => ({ i, v: c.num![i]! }))
      .sort((a, b) => a.v - b.v),
    n = got.length;
  if (n < 20 || n > 3000 || new Set(got.map((q) => q.v)).size < Math.min(12, n / 3)) return null;
  const mid = mean(got.map((q) => q.v)),
    s = sd(got.map((q) => q.v)),
    dp = Math.min(6, c.dp + 1);
  if (!s) return null;
  return {
    kind: "normal",
    parts: { was: X?.name ?? c.name, now: c.name, ...(id ? { name: id.name } : {}) },
    a: "In a normal spread",
    b: cap(said(c)),
    theA: "a normal spread",
    theB: low(said(c)),
    names: got.map((q) => (id ? squash(id.raw[q.i] ?? "") || null : null)),
    A: got.map((_, k) => Number((mid + s * normalAt((k + 0.5) / n)).toFixed(dp))),
    B: got.map((q) => q.v),
    dp,
    ...(c.unit ? { unit: c.unit } : {}),
  };
}
/** A row for each reading, with who it is of in one column and how it was taken in another. */
function long(t: Table, m: Material, text: string): Pair | null {
  const rows = kept(t);
  for (const by of t.cols.filter((c) => !c.made && !c.num && c.levels?.length === 2)) {
    const [la, lb] = by.levels! as [string, string],
      raters = RATER.test(by.name) || (RATER.test(la) && RATER.test(lb)),
      model = MODEL.test(la) !== MODEL.test(lb) && (TRUE.test(la) || TRUE.test(lb));
    if (!raters && !model && (STATE.test(la) || STATE.test(lb) || !setAgainst(text, la, lb))) continue;
    for (const id of t.cols.filter((c) => c !== by && !c.made && c.type !== "date")) {
      const at = new Map<string, [number, number]>();
      let ok = true;
      for (const i of rows) {
        const k = squash(id.raw[i] ?? ""),
          l = by.lv![i]!;
        if (!k || l < 0) continue;
        const q = at.get(k) ?? at.set(k, [-1, -1]).get(k)!;
        if (q[l as 0 | 1] >= 0) {
          ok = false;
          break;
        }
        q[l as 0 | 1] = i;
      }
      if (!ok || at.size < FEWEST || [...at.values()].filter((q) => q[0] >= 0 && q[1] >= 0).length < at.size * 0.7) continue;
      const v = t.cols.find((c) => !c.made && c !== id && c !== by && !!c.num && !c.levels && c.type === "number");
      if (!v) continue;
      const pick = (l: 0 | 1): (number | null)[] => [...at.values()].map((q) => (q[l] >= 0 && has(v, q[l]) ? v.num![q[l]]! : null)),
        S = (l: 0 | 1, name: string): Side => ({
          name: raters && !RATER.test(name) && name.length < 3 ? `${plainName(by.name)} ${name}` : name,
          v: pick(l),
          dp: v.dp,
          ...(v.unit ? { unit: v.unit } : {}),
        }),
        a = S(0, la),
        b = S(1, lb);
      if (!alike(a, b, 0.2)) continue;
      return settled(t, m, raters ? "raters" : model ? "model" : "two", { was: v.name, now: v.name, by: by.name, name: id.name }, a, b, [
        ...at.keys(),
      ]);
    }
  }
  return null;
}
/** What the two columns are of, where their headings share it: "weight" out of "Weight by scales" and "Weight by app". */
export const shared = (t: Table, p: Pair): string => {
  const A = words(plainName(sayCol(t, p.parts.was!))),
    B = words(plainName(sayCol(t, p.parts.now!)));
  return p.parts.by ? plainName(p.parts.was!) : A.filter((w) => B.some((q) => q.toLowerCase() === w.toLowerCase())).join(" ");
};
export { colOf };
