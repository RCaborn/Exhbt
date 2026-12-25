import { single } from "./cross";
import {
  answers,
  cap,
  EDGE,
  finish,
  footAxis,
  groups,
  has,
  inside,
  kept,
  LEAD,
  low,
  made,
  number,
  numbers,
  plural,
  portions,
  r1,
  say,
  scale,
  set,
  squash,
  titleOf,
  under,
  word,
} from "./kit";
import { unitFactor } from "../num";
import { written } from "../written";
import type { Copied, Fault, Form, Graph, Made, Material, Offer, Paper, Scene, Shade, Table, Told, Vouched } from "./types";
import type { Col } from "../table";

/**
 * How many fell in each step of a scale: a heap of dots for each step, as wide as the step is, a dot for one or for a round number of them. The steps
 * are the file's own ("0-9, 10-19, 20 and over", or 0, 1, 2, 3 of something), or worked out from single readings where the write-up says how many lay in
 * some stretch of the scale and the readings bear it out. What the title speaks of ("under half a minute", "the last fifteen minutes") is dark, with its count over it.
 *
 * On the recipe: `set.from` and `set.to` are the first and last step that is dark, `set.per` how many one dot stands for, `set.openLo` and `set.openHi` that
 * the end has no edge of its own, `set.up` that a step takes in its upper edge and not its lower ("1 to 10, 11 to 20"), `set.one` that a step is one whole number.
 */
type Step = { lo: number; hi: number; n: number };
type Steps = { S: Step[]; openLo?: boolean; openHi?: boolean; up?: boolean; one?: boolean; dp: number; unit?: string };
type Reach = {
  lo?: number;
  hi?: number;
  /** Whether an edge is in it: "30 or more" is, "over 30" isn't, and a stretch between two says neither. */ inLo?: boolean;
  inHi?: boolean;
  last?: number;
  first?: number;
  at: number;
};

/* ---------------- words that name a stretch ---------------- */

const LEN =
    "(?:s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?|years?|p|pence|pounds?|km|kg|cm|mm|m|g|miles?|metres?|%|percent|per cent)",
  X = `(?:[\u00a3$\u20ac]\\s?)?-?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?k\\b)?(?:\\s?${LEN}\\b|%)?`;
const plainWords = (t: string) =>
  t
    .replace(/\b(?:half a|a half) (minute|hour)\b/gi, (_, u: string) => (/m/i.test(u[0]!) ? "30 seconds" : "30 minutes"))
    .replace(/\bhalf[- ](?:an )?hour\b/gi, "30 minutes")
    .replace(/\b(?:a )?quarter(?: of an|-|\s)\s?hour\b/gi, "15 minutes")
    .replace(/\b(?:a|an|one) (second|minute|hour|day|week|month|year)\b/gi, "1 $1s")
    .replace(
      /\b(two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty)\b(?=[\s-](?:s|\w+s)\b|\s+(?:or|and|to)\b)/gi,
      (w) =>
        String(
          {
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
            fifteen: 15,
            twenty: 20,
            thirty: 30,
            forty: 40,
            fifty: 50,
            sixty: 60,
          }[w.toLowerCase()],
        ),
    );
/** "£1.2k" as 1200 in the scale's own unit, or null where the units can't be one. */
const amount = (t: string, unit: string | undefined): number | null => {
  const q = written(t)[0];
  if (!q) return null;
  const k = q.unit && unit ? unitFactor(q.unit, unit) : 1;
  return k === null ? null : q.v * k;
};
/** Every stretch of a scale the words name. */
function reaches(words: string, unit: string | undefined): Reach[] {
  const t = plainWords(words),
    out: Reach[] = [],
    put = (re: string, f: (q: RegExpMatchArray) => Omit<Reach, "at"> | null) => {
      for (const q of t.matchAll(new RegExp(re, "gi"))) {
        if (out.some((r) => Math.abs(r.at - q.index) < 3)) continue;
        const r = f(q);
        if (r) out.push({ ...r, at: q.index });
      }
    },
    a = (s?: string) => (s === undefined ? null : amount(s, unit));
  put(`\\b(?:between\\s)?(${X})(?:\\s(?:to|and)\\s|\\s?[-\u2013]\\s?)(${X})`, (q) => {
    const l = a(q[1]),
      h = a(q[2]);
    return l === null || h === null || h <= l || (/ and /.test(q[0]) && !/between/i.test(q[0])) ? null : { lo: l, hi: h };
  });
  put(`\\b(?:the\\s)?(last|final|first|opening)\\s(${X})`, (q) => {
    const v = a(q[2]);
    return v === null ? null : /last|final/i.test(q[1]!) ? { last: v } : { first: v };
  });
  put(`\\b(?:under|below|less than|fewer than|shorter than|younger than|lower than|within|inside|before)[\\s-](${X})`, (q) => {
    const v = a(q[1]);
    return v === null ? null : { hi: v, inHi: /within/i.test(q[0]) };
  });
  put(`\\b(?:over|above|more than|longer than|older than|higher than|beyond|past|after)[\\s-](${X})`, (q) => {
    const v = a(q[1]);
    return v === null ? null : { lo: v, inLo: false };
  });
  put(`\\b(?:at least|no less than|no fewer than)\\s(${X})`, (q) => {
    const v = a(q[1]);
    return v === null ? null : { lo: v, inLo: true };
  });
  put(`\\b(?:at most|up to|no more than)\\s(${X})`, (q) => {
    const v = a(q[1]);
    return v === null ? null : { hi: v, inHi: true };
  });
  put(`(${X})\\s(?:or|and)\\s(?:more|over|above|older|longer|higher)`, (q) => {
    const v = a(q[1]);
    return v === null ? null : { lo: v, inLo: true };
  });
  put(`(${X})\\s(?:or|and)\\s(?:less|fewer|under|below|younger|shorter|lower)`, (q) => {
    const v = a(q[1]);
    return v === null ? null : { hi: v, inHi: true };
  });
  return out.sort((p, q) => p.at - q.at);
}

/* ---------------- a table that has its steps already ---------------- */

const COUNTED =
    /\b(?:count|counts|frequency|freq|tally|number|no|n|how many|total|people|persons|responses|respondents|participants|students|pupils|patients|customers|visitors|households|cases|deaths|births|users|records|entries)\b/i,
  NOT_COUNTED =
    /%|\bper\b|\bpercent|\brate\b|\baverage|\bmean\b|\bmedian|\bshare\b|\bscore|\bindex\b|\bcumulative|\bprice|\bcost|\bspend|\bincome|\brevenue|\bsales\b|[\u00a3$\u20ac]|\bdensity\b|\bproportion\b|\bprob/i,
  WHEN =
    /\b(?:day|week|month|year|hour|round|trial|date|time|step|epoch|generation|cycle|run|season|rank|place|position|id|order|page|chapter|session|stage|level|class|grade)\b/i;
type Bit = { lo?: number; hi?: number };
const num = (t: string, k?: string) => Number(t) * (k ? 1000 : 1);
/** "0-9", "20 to 29 s", "[0, 10)", "under 18", "80+", "80 and over". */
function bit(raw: string): Bit | null {
  const t = squash(raw)
      .replace(/[\u00a3$\u20ac]/g, "")
      .replace(/(\d),(?=\d{3}\b)/g, "$1"),
    N = "(-?\\d+(?:\\.\\d+)?)\\s*(k(?![a-z]))?",
    U = "(?:\\s*[a-z%\u00b0\u00b5][\\w%/\u00b0 ]{0,14})?";
  let q = new RegExp(`^[[(]?\\s*${N}${U}\\s*(?:-|\u2013|\u2014|to|,|\\.\\.)\\s*${N}\\s*[\\])]?${U}$`, "i").exec(t);
  if (q) {
    const lo = num(q[1]!, q[2] ?? (q[4] && Number(q[1]) < Number(q[3]) ? q[4] : undefined)),
      hi = num(q[3]!, q[4]);
    return hi >= lo ? { lo, hi } : null;
  }
  q =
    new RegExp(`^(?:under|below|less than|fewer than|up to|<|<=|\u2264)\\s*${N}${U}$`, "i").exec(t) ??
    new RegExp(`^${N}${U}\\s*(?:or|and)\\s(?:under|below|less|fewer|younger)$`, "i").exec(t);
  if (q) return { hi: num(q[1]!, q[2]) };
  q =
    new RegExp(`^(?:over|above|more than|at least|>|>=|\u2265)\\s*${N}${U}$`, "i").exec(t) ??
    new RegExp(`^${N}\\s*(?:\\+|plus\\b)${U}$`, "i").exec(t) ??
    new RegExp(`^${N}${U}\\s*(?:\\+|(?:or|and) (?:over|above|more|older|up|longer))$`, "i").exec(t);
  return q ? { lo: num(q[1]!, q[2]) } : null;
}
type Ready = Steps & { v: Col; c: Col; rows: number[]; out: string[] };
function ready(t: Table, text: string): Ready | null {
  if (t.n < 4 || t.n > 60) return null;
  const rows = kept(t),
    cs = t.cols.filter(
      (c) => !c.made && !!c.num && c.type !== "date" && !NOT_COUNTED.test(c.name) && (!c.unit || (c.unit !== "%" && !/[\u00a3$\u20ac]/.test(c.unit))),
    );
  const counts = (v: Col, is: number[]) => {
    const ok = cs.filter(
        (c) => c !== v && is.every((i) => has(c, i) && c.num![i]! >= 0 && Number.isInteger(c.num![i]!)) && !bit(c.raw[is[0]!] ?? ""),
      ),
      one = ok.length === 1 ? ok[0]! : undefined;
    if (!one || one.unit) return undefined;
    const all = is.reduce((a, i) => a + one.num![i]!, 0);
    return all >= 20 && (COUNTED.test(one.name) || written(text).some((w) => w.v === all && !w.unit)) ? one : undefined;
  };
  for (const v of t.cols.filter((c) => !c.made)) {
    const B = rows.map((i) => ({ i, b: bit(v.raw[i] ?? "") })),
      is = B.filter((q) => q.b),
      whole = !!v.num && rows.length >= 4 && rows.every((i) => has(v, i) && Number.isInteger(v.num![i]!)) && !WHEN.test(v.name);
    if (is.length >= 4 && B.length - is.length <= 2) {
      const c = counts(
        v,
        is.map((q) => q.i),
      );
      if (!c) continue;
      const L = is
        .map((q) => ({ i: q.i, b: { ...q.b! } }))
        .sort((p, q) => (p.b.lo ?? -Infinity) - (q.b.lo ?? -Infinity) || (p.b.hi ?? Infinity) - (q.b.hi ?? Infinity));
      if (L.slice(1).some((q) => q.b.lo === undefined) || L.slice(0, -1).some((q) => q.b.hi === undefined)) continue;
      const E = L.flatMap((q) => [q.b.lo, q.b.hi]).filter((x): x is number => x !== undefined);
      if (E.every((x) => x >= 1500 && x <= 2100 && Number.isInteger(x))) continue;
      const dp = Math.min(4, Math.max(...E.map((x) => (String(x).split(".")[1] ?? "").length))),
        tiny = 10 ** -dp,
        gap = L.slice(1).map((q, k) => q.b.lo! - L[k]!.b.hi!);
      if (gap.some((g) => g < -1e-9 || (g > tiny * 1.001 && g > 1.001))) continue;
      const apart = gap.filter((g) => g > 1e-9).length > gap.length / 2,
        step = apart ? Math.max(...gap) : 0,
        five = (x: number) => Math.abs(x / (5 * step) - Math.round(x / (5 * step))) < 1e-6,
        up =
          apart &&
          L.every((q) => q.b.hi === undefined || five(q.b.hi)) &&
          L.filter((q) => q.b.lo !== undefined && q.b.hi !== undefined).every((q) => !five(q.b.lo!)),
        S = L.map((q) => ({ lo: q.b.lo ?? NaN, hi: q.b.hi ?? NaN, n: c.num![q.i]! }));
      for (let k = 0; k < S.length; k++)
        if (up) {
          if (k) S[k]!.lo = S[k - 1]!.hi;
          else if (L[0]!.b.lo !== undefined) S[0]!.lo -= step;
        } else if (k < S.length - 1) S[k]!.hi = S[k + 1]!.lo;
        else if (apart && L[k]!.b.hi !== undefined) S[k]!.hi += step;
      const openLo = L[0]!.b.lo === undefined,
        openHi = L.at(-1)!.b.hi === undefined;
      if (openLo) S[0]!.lo = S[0]!.hi - (S[1]!.hi - S[1]!.lo);
      if (openLo && S[0]!.lo < 0 && !L.some((q) => (q.b.lo ?? 0) < 0)) S[0]!.lo = 0;
      if (openHi) S.at(-1)!.hi = S.at(-1)!.lo + (S.at(-2)!.hi - S.at(-2)!.lo);
      if (S.some((q) => !(q.hi > q.lo))) continue;
      return {
        S,
        v,
        c,
        rows: L.map((q) => q.i),
        openLo,
        openHi,
        up,
        dp,
        unit: v.unit ?? headUnit(v.name) ?? tailUnit(v.raw[L[0]!.i] ?? ""),
        out: B.filter((q) => !q.b && !/^\s*(?:total|all|sum)\b/i.test(v.raw[q.i] ?? "")).map((q) => `${v.raw[q.i]}, ${number(c.num![q.i] ?? 0)}`),
      };
    }
    if (whole) {
      const c = counts(v, rows);
      if (!c || (!COUNTED.test(c.name) && !written(text).length)) continue;
      const L = [...rows].sort((p, q) => v.num![p]! - v.num![q]!),
        V = L.map((i) => v.num![i]!);
      if (
        V[0]! > 5 ||
        V[0]! < 0 ||
        V.some((x, k) => k > 0 && x !== V[k - 1]! + 1) ||
        (COUNTED.test(v.name) && /^(?:n|count|frequency)$/i.test(v.name))
      )
        continue;
      return {
        S: L.map((i) => ({ lo: v.num![i]! - 0.5, hi: v.num![i]! + 0.5, n: c.num![i]! })),
        v,
        c,
        rows: L,
        one: true,
        dp: 1,
        unit: v.unit,
        out: [],
      };
    }
  }
  return null;
}
const headUnit = (n: string): string | undefined => {
    const q = /\(([^)]{1,8})\)\s*$/.exec(n)?.[1] ?? /\b(minutes?|mins?|seconds?|secs?|hours?|hrs?)\b/i.exec(n)?.[1];
    return q && unitFactor(q.toLowerCase(), q.toLowerCase()) !== null
      ? q
          .toLowerCase()
          .replace(/^minutes?$|^mins$/, "min")
          .replace(/^seconds?$|^secs?$/, "s")
          .replace(/^hours?$|^hrs?$/, "h")
      : undefined;
  },
  tailUnit = (r: string): string | undefined => {
    const q = /\d\s?([A-Za-z%]{1,4})$/.exec(squash(r))?.[1];
    return q && q !== "k" && ["s", "km", "kg", "\u00a3", "%"].some((u) => unitFactor(q, u) !== null) ? q : undefined;
  };

/* ---------------- steps worked out from single readings ---------------- */

type Raw = Steps & { v: Col; n: number; from: number; to: number };
const inIt = (v: number, r: Reach, up: boolean): boolean =>
  (r.lo === undefined || ((r.inLo ?? !up) ? v >= r.lo - 1e-9 : v > r.lo + 1e-9)) &&
  (r.hi === undefined || ((r.inHi ?? up) ? v <= r.hi + 1e-9 : v < r.hi - 1e-9));
const NICE = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 50, 60, 100];
/** A stretch the write-up counts, where the readings give the very count or share it states in the same sentence. */
function counted(t: Table, text: string, title?: string): Raw | null {
  const rows = kept(t);
  if (rows.length < 30) return null;
  const says = squash(text)
    .split(/(?<=[.!?])\s+(?=[A-Z\d])/)
    .filter((s) => s.length < 400);
  for (const v of numbers(t, 30)) {
    if (v.type !== "number" && v.type !== "order") continue;
    const V = rows.filter((i) => has(v, i)).map((i) => v.num![i]!);
    if (new Set(V).size < 8) continue;
    const lo = Math.min(...V),
      hi = Math.max(...V),
      unit = v.unit ?? headUnit(v.name) ?? (/^age\b/i.test(v.name) ? "years" : undefined),
      whole = V.every(Number.isInteger);
    for (const s of says) {
      const W = written(s);
      if (!W.length) continue;
      for (const r0 of reaches(s, unit)) {
        const r: Reach =
          r0.last !== undefined
            ? { lo: ceil(hi, r0.last) - r0.last, hi: ceil(hi, r0.last), at: r0.at }
            : r0.first !== undefined
              ? { lo: floor(lo, r0.first), hi: floor(lo, r0.first) + r0.first, at: r0.at }
              : r0;
        if ((r.lo !== undefined && r.lo >= hi) || (r.hi !== undefined && r.hi <= lo) || ((r.lo ?? -Infinity) <= lo && (r.hi ?? Infinity) >= hi))
          continue;
        for (const up of r.inLo === false || r.inHi === true || r0.last !== undefined ? [true, false] : [false, true]) {
          if ((r.inLo !== undefined && r.inLo === up) || (r.inHi !== undefined && r.inHi !== up)) continue;
          const n = V.filter((x) => inIt(x, r, up)).length,
            edges = [r.lo, r.hi, r0.last, r0.first];
          if (
            n < 2 ||
            !W.some(
              (w) =>
                (w.unit === "%"
                  ? Math.abs((100 * n) / V.length - w.v) < 0.51 * 10 ** -w.dp
                  : (!w.unit && w.v === n) || (w.v === n && !edges.includes(w.v))) && !edges.includes(w.v),
            )
          )
            continue;
          if (
            title &&
            reaches(title, unit).length &&
            !reaches(title, unit).some(
              (q) =>
                (q.last !== undefined && q.last === r0.last) || (q.first !== undefined && q.first === r0.first) || (q.lo === r0.lo && q.hi === r0.hi),
            )
          )
            continue;
          const S = cut(V, r, up, /\bany other\b/i.test(`${title ?? ""} ${s}`), whole);
          if (!S) continue;
          const a = S.findIndex((q) => r.lo === undefined || q.lo >= r.lo - 1e-9),
            b = r.hi === undefined ? S.length - 1 : S.findIndex((q) => q.hi >= r.hi! - 1e-9);
          if (a < 0 || b < a) continue;
          return {
            S,
            v,
            n: V.length,
            up,
            unit,
            from: a,
            to: b,
            dp: Math.max(
              0,
              Math.min(
                4,
                ...[Math.max(...S.flatMap((q) => [q.lo, q.hi]).map((x) => (String(Math.round(x * 1e6) / 1e6).split(".")[1] ?? "").length))],
              ),
            ),
          };
        }
      }
    }
  }
  return null;
}
const ceil = (v: number, w: number) => {
    const k = 10 ** Math.floor(Math.log10(Math.max(1e-9, w)));
    return Math.ceil((v / k) * 2 - 1e-9) * k * 0.5;
  },
  floor = (v: number, w: number) => {
    const k = 10 ** Math.floor(Math.log10(Math.max(1e-9, w)));
    return Math.floor((v / k) * 2 + 1e-9) * k * 0.5;
  };
/** Steps of a round width with an edge at each end of the stretch. */
function cut(V: number[], r: Reach, up: boolean, alike: boolean, whole: boolean): Step[] | null {
  const lo = Math.min(...V),
    hi = Math.max(...V),
    e = r.lo ?? r.hi!,
    wide = r.lo !== undefined && r.hi !== undefined ? r.hi - r.lo : Math.abs(e - (lo >= 0 && lo < e * 0.6 ? 0 : lo)),
    k = 10 ** Math.floor(Math.log10(hi - lo || 1) - 1),
    on = (w: number, x: number) => Math.abs(x / w - Math.round(x / w)) < 1e-6,
    W = [0.1, 1, 10]
      .flatMap((m) => NICE.map((q) => q * m * k))
      .filter(
        (w) =>
          (!whole || Number.isInteger(Math.round(w * 1e6) / 1e6)) &&
          (r.lo === undefined || r.hi === undefined ? on(w, e) : on(w, wide)) &&
          (hi - lo) / w >= 4 &&
          (hi - lo) / w <= 30,
      );
  if (!W.length) return null;
  const want = Math.min(16, Math.max(7, Math.sqrt(V.length))),
    w =
      alike && W.some((x) => Math.abs(x - wide) < 1e-6)
        ? wide
        : W.sort((a, b) => Math.abs(Math.log((hi - lo) / a / want)) - Math.abs(Math.log((hi - lo) / b / want)))[0]!,
    base = e - Math.ceil((e - lo) / w - 1e-9) * w,
    S: Step[] = [];
  for (let x = base; up ? x < hi - 1e-9 : x <= hi + 1e-9; x += w) {
    const a = Math.round(x * 1e6) / 1e6,
      b = Math.round((x + w) * 1e6) / 1e6;
    S.push({ lo: a, hi: b, n: V.filter((v) => (up ? v > a + 1e-9 && v <= b + 1e-9 : v >= a - 1e-9 && v < b - 1e-9)).length });
    if (S.length > 60) return null;
  }
  if (up && V.some((v) => v <= base + 1e-9)) {
    S.unshift({ lo: base - w, hi: base, n: V.filter((v) => v <= base + 1e-9).length });
  }
  return S.reduce((a, q) => a + q.n, 0) === V.length ? S : null;
}

/* ---------------- making it ---------------- */

const nounOf = (name: string): string | undefined => {
  const t = squash(name.replace(/\([^)]*\)/g, " ")),
    of = /\b(?:number|no\.?|count|frequency|tally) of (.+)$/i.exec(t)?.[1];
  if (of) return low(of);
  return /^(?:count|frequency|freq\.?|tally|number|no\.?|n|total|how many|cases counted)$/i.test(t) || t.split(" ").length > 2
    ? undefined
    : isPlural(t)
      ? low(t)
      : undefined;
};
const isPlural = (w: string) => /(?:^|\s)(?:people|children|women|men)$|[^su]s$|[^aiou]us$/i.test(w) && !/is$/i.test(w);
const KIND = /\b(?:group|class|band|range|bin|step|bracket|row|category|interval|record)(?:e?s|ies)?$/i;
function build(t: Table, q: Steps & { v: Col; out?: string[] }, told: Told, text: string, noun: string | undefined, dark?: [number, number]): Made {
  const { S, unit } = q,
    all = S.reduce((a, x) => a + x.n, 0),
    per =
      [1, 2, 5]
        .flatMap((k) => [1, 10, 100, 1e3, 1e4, 1e5, 1e6].map((m) => k * m))
        .sort((a, b) => a - b)
        .find((p) => all / p <= 900) ?? 1e7,
    edge = (x: number, side: "lo" | "hi") => S.findIndex((s) => Math.abs((q.one ? (side === "lo" ? s.lo + 0.5 : s.hi - 0.5) : s[side]) - x) < 1e-6),
    tiny = 10 ** -q.dp;
  let at: [number, number] | undefined,
    kind = "",
    missed = false;
  for (const r of reaches(told.title, unit)) {
    if (r.last !== undefined) {
      const e = S.at(-1)!.hi,
        a = edge(e - r.last, "lo");
      if (a > 0) {
        at = [a, S.length - 1];
        kind = "last";
        break;
      }
      missed = true;
      continue;
    }
    if (r.first !== undefined) {
      const b = edge(S[0]!.lo + r.first, "hi");
      if (b >= 0 && b < S.length - 1) {
        at = [0, b];
        kind = "first";
        break;
      }
      missed = true;
      continue;
    }
    const a =
        r.lo === undefined
          ? 0
          : q.one
            ? edge(r.lo + (r.inLo === false ? 1 : 0), "lo")
            : Math.max(edge(r.lo, "lo"), edge(r.lo + tiny, "lo"), q.up && r.hi !== undefined ? edge(r.lo - tiny, "lo") : -1),
      b =
        r.hi === undefined
          ? S.length - 1
          : q.one
            ? edge(r.hi - (r.inHi === false ? 1 : 0), "hi")
            : Math.max(edge(r.hi, "hi"), edge(r.hi + tiny, "hi"));
    if (a < 0 || b < a || b < 0) {
      missed = true;
      continue;
    }
    if (a === 0 && b === S.length - 1) continue;
    at = [a, b];
    kind = r.lo === undefined ? "under" : r.hi === undefined ? "over" : "between";
    break;
  }
  const top = S.reduce((k, s, i) => (s.n / (s.hi - s.lo) > S[k]!.n / (S[k]!.hi - S[k]!.lo) ? i : k), 0),
    [from, to] = at ?? dark ?? [top, top];
  if (missed && !at) return { miss: "the title's stretch doesn't end where one of the steps does" };
  const rows = noun ?? (told.rowsAre && !KIND.test(told.rowsAre) ? low(told.rowsAre) : "records"),
    name = cap(squash(q.v.name.replace(/\([^)]*\)\s*$/, "").replace(/_/g, " "))),
    set0 = {
      from,
      to,
      per,
      ...(kind ? { kind } : {}),
      ...(q.openLo ? { openLo: true } : {}),
      ...(q.openHi ? { openHi: true } : {}),
      ...(q.up ? { up: true } : {}),
      ...(q.one ? { one: true } : {}),
      edges: [...S.map((x) => x.lo), S.at(-1)!.hi].map((x) => Math.round(x * 1e6) / 1e6),
      dp: q.dp,
      ...(unit ? { unit } : {}),
    };
  const data = {
    rows: S.length,
    cols: [
      groups(
        "name",
        S.map((s, i) => stepSaid(S, i, i, { ...q, unit: undefined })),
      ),
      made(
        "n",
        S.map((s) => s.n),
        0,
      ),
    ],
  };
  if (new Set(data.cols[0]!.levels).size < S.length) return { miss: "two steps have one name" };
  return finish(
    classes,
    {
      t,
      data,
      names: { name, n: cap(rows), row: told.rowIs && low(told.rowsAre ?? "") === rows ? low(told.rowIs) : single(rows.replace(/ves$/, "f")), rows },
      set: set0,
      y: ["n"],
      notes: [
        ...(q.out?.length ? [`Left out, with no place on the scale: ${q.out.join("; ")}.`] : []),
        ...(q.openHi || q.openLo
          ? [
              `${q.openHi && q.openLo ? "The two ends have" : q.openHi ? "The last step has" : "The first step has"} no edge in the file, so ${q.openHi && q.openLo ? "each is" : "it is"} drawn as wide as the step beside it.`,
            ]
          : []),
      ],
    },
    { ...told, strong: [] },
    text,
  );
}
type Way = { openLo?: boolean; openHi?: boolean; up?: boolean; one?: boolean; dp: number; unit?: string };
/** "under 30 s", "76 to 90", "70 or more", "3". */
function stepSaid(S: { lo: number; hi: number }[], a: number, b: number, w: Way, kind = ""): string {
  const lo = S[a]!.lo,
    hi = S[b]!.hi,
    u = w.unit,
    dpOf = (x: number) => Math.min(w.dp, (String(Math.round(x * 1e6) / 1e6).split(".")[1] ?? "").length),
    f = (x: number, bare = false) => say(x, dpOf(x), bare || u === "years" ? undefined : u);
  if (w.one) {
    const p = lo + 0.5,
      q = hi - 0.5;
    return b === S.length - 1 && a < b && kind === "over"
      ? `${f(p)} or more`
      : a === 0 && a < b && kind === "under"
        ? `${f(q)} or fewer`
        : p === q
          ? f(p)
          : `${f(p, true)} to ${f(q)}`;
  }
  if (b === S.length - 1 && a > 0 && (w.openHi || kind === "over")) return w.up ? `over ${f(lo)}` : `${f(lo)} or more`;
  if (a === 0 && b < S.length - 1 && (w.openLo || kind === "under")) return w.up ? `${f(hi)} or less` : `under ${f(hi)}`;
  const whole = Number.isInteger(lo) && Number.isInteger(hi) && w.dp === 0,
    money = !!u && /^[\u00a3$\u20ac]/.test(u),
    A = whole && w.up ? lo + 1 : lo,
    B = whole && !w.up ? hi - 1 : hi;
  return A === B ? f(A) : `${f(A, !money)} to ${f(B)}`;
}

/* ---------------- asking a finished graph ---------------- */

const stepsOf = (g: Graph): Step[] => {
  const E = set<number[]>(g, "edges", []),
    n = g.val("n");
  return E.slice(1).map((hi, i) => ({ lo: E[i]!, hi, n: Math.max(0, n[i] ?? 0) }));
};
const wayOf = (g: Graph): Way => ({
  openLo: set(g, "openLo", false),
  openHi: set(g, "openHi", false),
  up: set(g, "up", false),
  one: set(g, "one", false),
  dp: set(g, "dp", 0),
  unit: g.r.set?.unit as string | undefined,
});
const span = (g: Graph, S = stepsOf(g)): [number, number] => [Math.min(S.length - 1, set(g, "from", 0)), Math.min(S.length - 1, set(g, "to", 0))],
  perOf = (g: Graph) => set(g, "per", 1),
  rowsOf = (g: Graph) => g.r.names.rows ?? "records";
const sum = (S: Step[], a = 0, b = S.length - 1) => S.slice(a, b + 1).reduce((x, q) => x + q.n, 0),
  darkSaid = (g: Graph, S = stepsOf(g)) => {
    const [a, b] = span(g, S);
    return S.length ? stepSaid(S, a, b, wayOf(g), set<string>(g, "kind", "")) : "";
  };
/** Whether no other stretch as wide holds as many. */
const fullest = (S: Step[], a: number, b: number): boolean => {
  const mine = sum(S, a, b),
    w = S[b]!.hi - S[a]!.lo;
  for (let i = 0; i < S.length; i++)
    for (let j = i; j < S.length; j++)
      if (i > b || j < a) {
        const v = S[j]!.hi - S[i]!.lo;
        if (v <= w + 1e-6 && sum(S, i, j) >= mine) return false;
      }
  return true;
};

/* ---------------- drawing ---------------- */

type Laid = { x: (v: number) => number; heaps: { x0: number; x1: number; top: number; pts: [number, number][] }[]; rad: number };
function lay(S: Step[], per: number, x0: number, x1: number, foot: number, H: number, most: number): Laid {
  const lo = S[0]!.lo,
    hi = S.at(-1)!.hi,
    x = (v: number) => x0 + ((v - lo) / (hi - lo)) * (x1 - x0),
    least = Math.min(...S.map((q) => x(q.hi) - x(q.lo))),
    gap = Math.min(10, Math.max(2, least * 0.14)),
    D = S.map((q) => (q.n > 0 ? Math.max(1, Math.round(q.n / per)) : 0)),
    room = S.map((q) => x(q.hi) - x(q.lo) - gap),
    across = (k: number, a: number) => Math.max(1, Math.floor(room[k]! / a + 1e-6));
  let a = most;
  while (a > 1.6 && S.some((_, k) => Math.ceil(D[k]! / across(k, a)) * a > H)) a *= 0.985;
  // Every heap has as many dots to a level as its width holds, so a step twice as wide with the same count stands half as high.
  const rad = a * 0.41;
  return {
    x,
    rad,
    heaps: S.map((q, k) => {
      const m = across(k, a),
        cx = (x(q.lo) + x(q.hi)) / 2,
        w = room[k]! / m,
        sp = Math.min(w, a * 1.45),
        pts: [number, number][] = Array.from({ length: D[k]! }, (_, i) => {
          const lv = Math.floor(i / m),
            on = Math.min(m, D[k]! - lv * m);
          return [cx + ((i % m) - (m - 1) / 2) * sp, foot - 3 - rad - lv * a];
        });
      return { x0: x(q.lo), x1: x(q.hi), top: foot - 3 - Math.ceil(D[k]! / m) * a, pts };
    }),
  };
}
function draw(s: Scene, g: Graph): void {
  const S = stepsOf(g),
    z = s.tag,
    big = s.phone ? 25 : 30,
    x0 = 2,
    x1 = s.w - EDGE;
  if (!S.length || !sum(S)) {
    s.h = 60;
    return;
  }
  const [a, b] = span(g, S),
    w = wayOf(g),
    H = s.phone ? 180 : 210,
    L0 = lay(S, perOf(g), x0, x1, 0, H, s.phone ? 11 : 15),
    n = sum(S, a, b),
    all = sum(S),
    printed =
      !g.brief &&
      S.length <= 10 &&
      S.every((q, k) => q.n === 0 || (k >= a && k <= b && a === b) || L0.heaps[k]!.x1 - L0.heaps[k]!.x0 > s.m(number(q.n), z, "r") + 6),
    lift = printed ? z * LEAD + 2 : 0;
  // The count stands over the dark heaps, above whatever is under the words, with a bracket as wide as the stretch.
  const words = [
      { text: number(n), size: big, weight: "f" as const },
      { text: `of ${number(all)}` },
      { text: w.one && low(g.name("name")).split(" ").length < 4 ? `${darkSaid(g, S)} ${low(g.name("name"))}` : darkSaid(g, S) },
    ],
    box = s.size(words),
    A = L0.heaps[a]!.x0,
    B = L0.heaps[b]!.x1,
    cx = Math.max(x0 + box.w / 2, Math.min(x1 - box.w / 2, (A + B) / 2)),
    bar = Math.min(...L0.heaps.slice(a, b + 1).map((h) => h.top - (a === b ? 0 : lift))) - 8,
    below = Math.min(
      bar,
      ...L0.heaps
        .filter((h, k) => h.x1 > cx - box.w / 2 - 6 && h.x0 < cx + box.w / 2 + 6 && S[k]!.n)
        .map((h, k) => h.top - (k >= a && k <= b && a === b ? 0 : lift) - 6),
    ),
    high = Math.min(below - 5 - box.h, ...L0.heaps.map((h) => h.top - lift)),
    foot = -high + 2,
    L = lay(S, perOf(g), x0, x1, foot, H, s.phone ? 11 : 15);
  s.line("ground", `M${r1(x0)} ${r1(foot)}H${r1(x1)}`, "gx-axis");
  const soft = L.heaps.flatMap((h, k) => (k < a || k > b ? h.pts : [])),
    strong = L.heaps.flatMap((h, k) => (k >= a && k <= b ? h.pts : []));
  if (soft.length) s.marks("marks", "soft", soft, L.rad, { halo: false });
  if (strong.length) s.marks("finding", "strong", strong, L.rad, { halo: false });
  for (const h of L.heaps) if (h.pts.length) s.room.hold({ x: h.x0, y: h.top, w: h.x1 - h.x0, h: foot - h.top }, "mark");
  s.line("guides", `M${r1(A + 1)} ${r1(foot + bar + 5)}V${r1(foot + bar)}H${r1(Math.max(B - 1, A + 4))}V${r1(foot + bar + 5)}`, "gx-lead");
  s.write("finding", words, cx, foot + below - 5 - box.h, "middle", { halo: true });
  if (below < bar - 12) s.line("guides", `M${r1((A + B) / 2)} ${r1(foot + below - 2)}V${r1(foot + bar)}`, "gx-lead");
  if (printed)
    L.heaps.forEach((h, k) => {
      if (S[k]!.n && !(a === b && k === a))
        s.write(
          k >= a && k <= b ? "finding" : "groups",
          [{ text: number(S[k]!.n), ...(k >= a && k <= b ? { weight: "b" as const } : { tone: "muted" as const }) }],
          (h.x0 + h.x1) / 2,
          h.top - z * LEAD + 1,
          "middle",
          { halo: true },
        );
    });
  const money = !!w.unit && /^[\u00a3$\u20ac%]/.test(w.unit),
    dpOf = (x: number) => Math.min(w.dp, (String(Math.round(x * 1e6) / 1e6).split(".")[1] ?? "").length),
    E = w.one
      ? S.map((q) => ({ v: q.lo + 0.5, text: number(q.lo + 0.5) }))
      : [...S.map((q) => q.lo), S.at(-1)!.hi].map((v) => ({ v, text: say(v, dpOf(v), money ? w.unit : undefined) })),
    text = E.map((e, k) => ({ ...e, text: !w.one && w.openLo && k === 0 ? "less" : !w.one && w.openHi && k === E.length - 1 ? "more" : e.text })),
    wide = Math.max(...text.map((e) => s.m(e.text, z, "r"))) + 12,
    near = Math.min(...text.slice(1).map((e, k) => L.x(e.v) - L.x(text[k]!.v))),
    level = S.every((q) => Math.abs(q.hi - q.lo - (S[0]!.hi - S[0]!.lo)) < 1e-6),
    every = !level ? 1 : ([1, 2, 3, 4, 5, 6, 10, 12].find((k) => near * k >= wide) ?? 20),
    round = text.findIndex((e) => Math.abs(e.v / (every * (S[0]!.hi - S[0]!.lo)) - Math.round(e.v / (every * (S[0]!.hi - S[0]!.lo)))) < 1e-6),
    start = every > 1 && round > 0 && round < every ? round : 0;
  s.h = footAxis(
    s,
    scale(S[0]!.lo, S.at(-1)!.hi, x0, x1),
    text.filter((_, k) => k % every === start),
    foot,
    x0,
    x1,
    g.headed(g.name("name"), w.unit === "years" || headUnit(g.name("name")) === w.unit ? undefined : w.unit),
    {},
  );
  if (!level) under(s, "The steps aren\u2019t all as wide, so a wider one spreads its dots along more of the scale.", true);
  answers(
    s,
    classes,
    g,
    L.heaps.map((h, k) => ({
      x: (h.x0 + h.x1) / 2,
      y: h.pts.length ? (h.top + foot) / 2 : foot - 4,
      k,
      shade: k >= a && k <= b ? ("strong" as const) : ("soft" as const),
    })),
    Array.from({ length: b - a + 1 }, (_, i) => a + i),
  );
}

const noun = (t: Table, told?: Told) => {
  const n = t.rowName && !/^(?:row|name|reading|record)$/i.test(t.rowName) ? low(plural(t.rowName, 2)) : undefined;
  return told?.rowsAre && !KIND.test(told.rowsAre) ? low(told.rowsAre) : n;
};
export const classes: Form = {
  id: "classes",
  offers(t, m) {
    const q = ready(t, m.text);
    if (q)
      return [
        {
          form: "classes",
          table: t.id,
          parts: { name: q.v.name, n: q.c.name },
          says: `how many fell in each step of ${low(q.v.name.replace(/\([^)]*\)/g, "").trim())
            .split(" ")
            .slice(0, 4)
            .join(" ")}, a dot for each`,
        } satisfies Offer,
      ];
    const r = counted(t, m.text);
    return r
      ? [
          {
            form: "classes",
            table: t.id,
            parts: { v: r.v.name },
            says: `how many fell in each step of ${low(r.v.name.replace(/\([^)]*\)/g, "").trim())
              .split(" ")
              .slice(0, 4)
              .join(" ")}, a dot for each`,
          } satisfies Offer,
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table);
    if (!t) return { miss: "no such table" };
    if (o.parts.n) {
      const q = ready(t, m.text);
      return q ? build(t, q, told, m.text, nounOf(q.c.name)) : { miss: "no steps with a count for each" };
    }
    const r = counted(t, m.text, told.title);
    return r
      ? build(t, r, told, m.text, noun(t, told), [r.from, r.to])
      : { miss: "the write-up counts no stretch of these readings that the file bears out" };
  },
  fromCopied(p: Copied, paper: Paper) {
    if (
      ["lines", "cloud", "dates", "whole", "shares", "picture"].includes(p.kind) ||
      p.across.length > 1 ||
      p.rows.length < 4 ||
      !p.rows.every((r) => r.cells.length === 1 && r.cells[0])
    )
      return null;
    for (const t of paper.m.tables) {
      const q = ready(t, paper.text);
      if (
        !q ||
        q.S.length !== p.rows.length ||
        !p.rows.every((r) => q.S.some((s) => s.n === r.cells[0]!.v)) ||
        new Set(p.rows.map((r) => r.cells[0]!.v)).size !== new Set(q.S.map((s) => s.n)).size
      )
        continue;
      return build(
        t,
        q,
        { title: p.title, strong: [], rowIs: p.rowIs, rowsAre: p.rowsAre, measure: p.measure, ...(p.tested ? { tested: p.tested } : {}) },
        paper.text,
        nounOf(q.c.name),
      );
    }
    return null;
  },
  facts(g) {
    const S = stepsOf(g);
    if (!S.length) return [];
    const [a, b] = span(g, S),
      all = sum(S),
      n = sum(S, a, b),
      w = wayOf(g),
      rows = low(rowsOf(g)),
      said = darkSaid(g, S),
      v = low(g.name("name")),
      out: Vouched[] = [{ key: "in", value: n, dp: 0, of: all, whole: "n", says: `${rows} ${v} ${said}` }];
    if (all)
      out.push(
        { key: "in%", value: (100 * n) / all, dp: 1, unit: "%", says: `share of ${rows} ${v} ${said}` },
        { key: "out%", value: 100 - (100 * n) / all, dp: 1, unit: "%", says: "share of the rest others" },
      );
    out.push({ key: "n", value: all, dp: 0, says: `${rows} in all` }, { key: "out", value: all - n, dp: 0, says: "the rest others" });
    const o = w.one ? 0.5 : 0,
      whole = w.dp === 0 && !w.one,
      kind = set<string>(g, "kind", "");
    out.push(
      { key: "lo", value: S[a]!.lo + o, dp: w.one ? 0 : w.dp, unit: w.unit, says: `over from after ${v}` },
      { key: "hi", value: S[b]!.hi - o, dp: w.one ? 0 : w.dp, unit: w.unit, says: `under to before within ${v}` },
      ...(whole
        ? [
            { key: "first", value: S[a]!.lo + (w.up ? 1 : 0), dp: 0, unit: w.unit, says: `from ${v}` },
            { key: "final", value: S[b]!.hi - (w.up ? 0 : 1), dp: 0, unit: w.unit, says: `to ${v}` },
          ]
        : []),
      ...(kind === "last" || kind === "first" ? [{ key: "wide", value: S[b]!.hi - S[a]!.lo, dp: w.dp, unit: w.unit, says: `the ${kind}` }] : []),
    );
    S.forEach((q, k) => out.push({ key: `n:${word(g, "name", k)}`, value: q.n, dp: 0, of: all, says: `${rows} at ${word(g, "name", k)}` }));
    return out;
  },
  draw,
  tile(s, g) {
    const S = stepsOf(g),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (!S.length || !sum(S)) return;
    const [a, b] = span(g, S),
      L = lay(S, perOf(g), 8, s.w - 8, H - 8, H - 18, 12);
    s.line("ground", `M8 ${r1(H - 8)}H${r1(s.w - 8)}`, "gx-axis");
    const soft = L.heaps.flatMap((h, k) => (k < a || k > b ? h.pts : [])),
      strong = L.heaps.flatMap((h, k) => (k >= a && k <= b ? h.pts : []));
    if (soft.length) s.marks("marks", "soft", soft, L.rad, { halo: false });
    if (strong.length) s.marks("finding", "strong", strong, L.rad, { halo: false });
    answers(
      s,
      classes,
      g,
      L.heaps.map((h, k) => ({ x: (h.x0 + h.x1) / 2, y: (h.top + H - 8) / 2, k, shade: k >= a && k <= b ? ("strong" as const) : ("soft" as const) })),
      Array.from({ length: b - a + 1 }, (_, i) => a + i),
    );
  },
  count(g, brief) {
    const per = perOf(g),
      all = sum(stepsOf(g)),
      rows = low(rowsOf(g));
    return per === 1 ? `${number(all)} ${rows}, one dot each.` : `Each dot is ${number(per)} ${rows}${brief ? "" : `, of ${number(all)} in all`}.`;
  },
  speak(g) {
    const S = stepsOf(g),
      [a, b] = span(g, S),
      all = sum(S);
    if (!S.length) return "Nothing was counted.";
    const top = S.reduce((k, q, i) => (q.n > S[k]!.n ? i : k), 0);
    return `${number(sum(S, a, b))} of ${number(all)} ${low(rowsOf(g))}, ${darkSaid(g, S)}. The fullest step is ${word(g, "name", top)}, with ${number(S[top]!.n)}.`;
  },
  table(g) {
    const S = stepsOf(g),
      [a, b] = span(g, S),
      w = wayOf(g),
      all = sum(S);
    return {
      heads: [w.unit && w.unit !== "years" ? `${g.name("name")} (${w.unit})` : g.name("name"), g.name("n")],
      rows: [
        ...S.map((q, k) => [word(g, "name", k), number(q.n)]),
        ...(a < b && S.length ? [[darkSaid(g, S), number(sum(S, a, b))]] : []),
        ["All", number(all)],
      ],
    };
  },
  press(g, k) {
    const S = stepsOf(g),
      [a, b] = span(g, S),
      all = sum(S),
      q = S[k]!;
    return {
      title: stepSaid(S, k, k, wayOf(g)),
      rows: [
        { shade: (k >= a && k <= b ? "strong" : "soft") as Shade, text: `${number(q.n)} ${low(rowsOf(g))}` },
        ...(all ? [{ text: `${number((100 * q.n) / all, 1)}% of ${number(all)}` }] : []),
      ],
    };
  },
  own(g) {
    const S = stepsOf(g),
      all = sum(S),
      v = g.name("name");
    if (!S.length || !all) return "Nothing was counted";
    const [a, b] = span(g, S),
      t = `${v} ${isPlural(v) ? "were" : "was"} ${darkSaid(g, S)} for ${number(sum(S, a, b))} of ${number(all)} ${inside(rowsOf(g))}`;
    return t.split(" ").length <= 12 ? t : `${number(sum(S, a, b))} of ${number(all)} were ${darkSaid(g, S)}`;
  },
  means(g, q): Fault[] {
    const S = stepsOf(g),
      all = sum(S),
      t = q.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (S.length < 4 || all < 20) return [{ rule: "M7", what: "too few to heap" }];
    const [a, b] = span(g, S),
      n = sum(S, a, b),
      share = (100 * n) / all;
    if (g.r.origin === "code") return t === classes.own(g) ? [] : bad("the counts have changed since this title was worked out");
    if (set<string>(g, "kind", "") && portions(t).some((p) => !p.holds(share) && !p.holds(100 - share)))
      return bad("the title gives another share of them");
    if (
      /\b(?:most|majority|mainly|mostly|usually)\b/i.test(t) &&
      !/\bmost (?:common|often|popular|likely|frequent)\b|\b(?:the|at) most\b/i.test(t) &&
      share <= 50
    )
      return bad("it wasn't most of them");
    if (/\b(?:few|hardly any|rarely|seldom|almost none|only a handful)\b/i.test(t) && !/\ba few\b/i.test(t) && share > 25)
      return bad("it was more than a few");
    if (/\bany other\b|\bbusiest\b|\bmost (?:common|often|popular|likely|frequent)\b|\bcommonest\b|\bpeak(?:ed)?\b/i.test(t) && !fullest(S, a, b))
      return bad("another stretch as wide holds as many");
    if (/\b(?:none|nobody|no one|never)\b/i.test(t) && n) return bad("there were some");
    return [];
  },
};
