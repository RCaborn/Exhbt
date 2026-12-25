import { normaliseUnit } from "../../num";
import { wordNumber } from "../../written";
import { agrees, alikeUnits, mean, saysOf, speaksOf } from "./shared";
import { manyTurns } from "./turns";
import type { Col } from "../../table";
import type { Material } from "../types";

/**
 * The stretches a write-up compares, "the first 20 minutes after the warm-up", "between 80 and 96 cm", found in the readings: a stretch stands only when
 * the average, the highest or the lowest of the readings in it comes to a number the write-up gives.
 */
export type Stretch = { lo: number; hi: number; name: string; /** Every reading but those of the other one. */ rest?: boolean };
const NUM = "(\\d+(?:[.,]\\d+)?|[a-z]+(?:-(?:one|two|three|four|five|six|seven|eight|nine))?)",
  UNIT =
    "(seconds?|secs?|s|minutes?|mins?|min|hours?|hrs?|h|days?|weeks?|metres?|meters?|m|cm|mm|km|kilometres?|centimetres?|millimetres?|degrees?|\u00b0c|ms|laps?|miles?)";
const SIZE: Record<string, [string, number]> = {
  s: ["t", 1],
  sec: ["t", 1],
  secs: ["t", 1],
  second: ["t", 1],
  seconds: ["t", 1],
  min: ["t", 60],
  mins: ["t", 60],
  minute: ["t", 60],
  minutes: ["t", 60],
  h: ["t", 3600],
  hr: ["t", 3600],
  hrs: ["t", 3600],
  hour: ["t", 3600],
  hours: ["t", 3600],
  ms: ["t", 0.001],
  d: ["t", 86400],
  day: ["t", 86400],
  days: ["t", 86400],
  mm: ["l", 0.001],
  cm: ["l", 0.01],
  m: ["l", 1],
  km: ["l", 1000],
  metre: ["l", 1],
  metres: ["l", 1],
  meter: ["l", 1],
  meters: ["l", 1],
  kilometre: ["l", 1000],
  kilometres: ["l", 1000],
  centimetre: ["l", 0.01],
  centimetres: ["l", 0.01],
  millimetre: ["l", 0.001],
  millimetres: ["l", 0.001],
};
/** An amount as the write-up gives it, in the column's own unit. */
function inUnit(n: string, u: string | undefined, own: string | undefined): number | null {
  const v = /^\d/.test(n) ? Number(n.replace(",", ".")) : wordNumber(n);
  if (v === null || Number.isNaN(v)) return null;
  if (!u) return v;
  const a = SIZE[u.toLowerCase()],
    b = SIZE[(own ?? "").toLowerCase()];
  if (!a || !b) return !own || normaliseUnit(u) === normaliseUnit(own) ? v : null;
  return a[0] === b[0] ? (v * a[1]) / b[1] : null;
}

/** Every stretch the write-up speaks of, before any is held against the readings. */
function spokenOf(X: readonly number[], unit: string | undefined, m: Material, turn?: string): Stretch[] {
  const lo = Math.min(...X),
    hi = Math.max(...X),
    gaps = X.slice(1)
      .map((v, i) => Math.abs(v - X[i]!))
      .sort((a, b) => a - b),
    step = gaps[Math.floor(gaps.length / 2)] ?? 0,
    out: Stretch[] = [],
    text = m.sentences.map((q) => q.text.replace(/[\u2013\u2014]/g, "-")),
    add = (a: number | null, b: number | null, name: string) => {
      if (a !== null && b !== null && b > a && b > lo && a < hi && !out.some((q) => Math.abs(q.lo - a) < 1e-6 && Math.abs(q.hi - b) < 1e-6))
        out.push({ lo: Math.max(lo, a), hi: Math.min(hi, b), name });
    };
  // Where a run settles in before anything is counted: a ten-minute warm-up.
  const skips = [0];
  for (const t of text)
    for (const q of t.matchAll(new RegExp(`\\b${NUM}[- ]${UNIT}(?: of)?[- ](?:warm|settl|rest|baseline|run-?in|cool|equilibr)`, "gi"))) {
      const v = inUnit(q[1]!, q[2], unit);
      if (v) skips.push(v);
    }
  for (const t of text) {
    for (const q of t.matchAll(new RegExp(`\\bfirst ${NUM} ${UNIT}\\b`, "gi"))) {
      const v = inUnit(q[1]!, q[2], unit);
      if (v)
        for (const k of skips)
          add(
            lo + k,
            lo + k + v - step * 0.5,
            k ? `first ${q[1]} ${q[2]} after the ${/warm/i.test(text.join(" ")) ? "warm-up" : "start"}` : `first ${q[1]} ${q[2]}`,
          );
    }
    for (const q of t.matchAll(new RegExp(`\\b(last|final) ${NUM} ${UNIT}\\b`, "gi"))) {
      const v = inUnit(q[2]!, q[3], unit);
      if (v) add(hi + step - v - step * 0.5, hi, `last ${q[2]} ${q[3]}`);
    }
    for (const q of t.matchAll(
      new RegExp(
        `\\b(?:(?:between|from|at|in|over|minutes?|seconds?|hours?|days?|depths?(?: of)?|the)\\s)?${NUM}(?: ?${UNIT})? ?(?:and|to|-|until) ?${NUM}(?: ?${UNIT})?(?![\\w.]*\\d)`,
        "gi",
      ),
    )) {
      const u = q[4] ?? q[2] ?? /\b(minute|second|hour|day)s? $/i.exec(t.slice(0, q.index + q[0].indexOf(q[1]!)))?.[1],
        a = inUnit(q[1]!, q[2] ?? u, unit),
        b = inUnit(q[3]!, u, unit);
      if (u || /between|from/i.test(q[0])) add(a, b, `${q[1]} to ${q[3]}${u ? ` ${u}` : ""}`);
    }
    for (const q of t.matchAll(
      new RegExp(`\\b(after|below|beyond|past|from|above|before|until|up to|under)(?: about| around| roughly| the)? ${NUM}(?: ?${UNIT})\\b`, "gi"),
    )) {
      const v = inUnit(q[2]!, q[3], unit),
        w = q[1]!.toLowerCase(),
        back = /before|until|up to|above|under/.test(w);
      if (v === null) continue;
      if (back) add(lo, v, `${w === "above" ? "above" : "before"} ${q[2]} ${q[3] ?? ""}`.trim());
      else add(v, hi, `${w === "below" ? "below" : "after"} ${q[2]} ${q[3] ?? ""}`.trim());
    }
  }
  if (turn) turnsSpoken(turn, text, lo, hi, add);
  return out;
}
/** "Nights 1 to 7", "the first three weeks", "from day 8": stretches of a run that is counted in turns. */
function turnsSpoken(
  turn: string,
  text: readonly string[],
  lo: number,
  hi: number,
  add: (a: number | null, b: number | null, name: string) => void,
): void {
  const w = `(?:${turn}|${manyTurns(turn)})`,
    many = manyTurns(turn),
    v = (n: string): number | null => (/^\d/.test(n) ? Number(n) : wordNumber(n));
  for (const t of text) {
    for (const q of t.matchAll(new RegExp(`\\b${w} ${NUM} ?(?:and|to|-|until|through|till) ?(?:${w} )?${NUM}(?![\\w.]*\\d)`, "gi")))
      add(v(q[1]!), v(q[2]!), `${many} ${q[1]} to ${q[2]}`);
    for (const q of t.matchAll(new RegExp(`\\b(first|last|final) ${NUM} ${w}\\b`, "gi"))) {
      const n = v(q[2]!);
      if (n && /first/i.test(q[1]!)) add(lo, lo + n - 1, `first ${q[2]} ${many}`);
      else if (n) add(hi - n + 1, hi, `last ${q[2]} ${many}`);
    }
    for (const q of t.matchAll(new RegExp(`\\b(after|from|since|before|until|up to) ${w} ${NUM}\\b(?! ?(?:to|-|until) ?\\d)`, "gi"))) {
      const n = v(q[2]!),
        k = q[1]!.toLowerCase();
      if (n === null) continue;
      if (/before/.test(k)) add(lo, n - 1, `before ${turn} ${q[2]}`);
      else if (/until|up to/.test(k)) add(lo, n, `up to ${turn} ${q[2]}`);
      else add(k === "after" ? n + 1 : n, hi, `${k} ${turn} ${q[2]}`);
    }
  }
}

export type Backed = {
  bands: Stretch[];
  /** Which measures' averages count the readings that aren't drawn, because the write-up's do. */ counts: string[];
  /** The averages the write-up gives, by measure and stretch. */ said: { part: string; band: number; dp: number }[];
};
const AVERAGE = /\b(?:averag\w*|mean\w*|typical\w*|normal\w*|usual\w*|around|about|held|sat|was|were|from|rose|fell|went|drop\w*|climb\w*)\b/i;
/** Two stretches at the most, those the write-up's own numbers bear out best, in the order they come. */
export function stretches(
  X: readonly number[],
  unit: string | undefined,
  ys: readonly { part: string; col: Col; V: readonly (number | null)[]; out: ReadonlySet<number> }[],
  m: Material,
  turn?: string,
): Backed {
  const says = saysOf(m),
    all = spokenOf(X, unit, m, turn),
    check = (q: Stretch, among: (v: number) => boolean) =>
      ys.flatMap(({ part, col, V, out }) => {
        const is = X.flatMap((x, i) => (V[i] !== null && among(x) ? [i] : [])),
          clean = is.filter((i) => !out.has(i));
        if (clean.length < 3) return [];
        const a = mean(clean.map((i) => V[i]!)),
          b = clean.length < is.length ? mean(is.map((i) => V[i]!)) : a;
        // The number's own sentence speaks of the measure, or it carries the measure's unit.
        const w =
          says
            .filter((s) => AVERAGE.test(s.s) && alikeUnits(s.unit, col.unit) && (speaksOf(s.s, col) || (!!s.unit && !!col.unit)))
            .find((s) => agrees(a, s)) ??
          (b !== a
            ? says.filter((s) => AVERAGE.test(s.s) && alikeUnits(s.unit, col.unit) && speaksOf(s.s, col)).find((s) => agrees(b, s))
            : undefined);
        return w ? [{ part, dp: w.dp, counted: !agrees(a, w), typed: `${w.k}:${w.at}` }] : [];
      });
  // "From 100 to 120 minutes" takes in the reading at 120 or stops short of it. The write-up's own average says which.
  const gaps = X.slice(1)
      .map((v, i) => Math.abs(v - X[i]!))
      .sort((a, b) => a - b),
    step = gaps[Math.floor(gaps.length / 2)] ?? 0,
    both1 = all.flatMap((q) => (/ to /.test(q.name) && q.hi - step / 2 > q.lo ? [q, { ...q, hi: q.hi - step / 2 }] : [q]));
  const scored = both1
    .map((q) => ({ q, hit: check(q, (v) => v >= q.lo - 1e-9 && v <= q.hi + 1e-9) }))
    .filter((c) => c.hit.length)
    .sort(
      (a, b) =>
        b.hit.length - a.hit.length ||
        both1.filter((q) => q.name === a.q.name).indexOf(a.q) - both1.filter((q) => q.name === b.q.name).indexOf(b.q) ||
        a.q.hi - a.q.lo - (b.q.hi - b.q.lo),
    );
  if (!scored.length) return { bands: [], counts: [], said: [] };
  const one = scored[0]!,
    used = new Set(one.hit.map((h) => h.typed)),
    two = scored.slice(1).filter((c) => (c.q.lo >= one.q.hi - 1e-9 || c.q.hi <= one.q.lo + 1e-9) && c.hit.some((h) => !used.has(h.typed)))[0],
    rest: Stretch = { lo: one.q.lo, hi: one.q.hi, name: "the rest", rest: true },
    apart = m.sentences.some((q) =>
      /\b(?:rest|elsewhere|outside|everywhere else|other (?:samples|readings|depths)|either side|above and below)\b/i.test(q.text),
    ),
    others = two && !apart ? [] : check(rest, (v) => v < one.q.lo - 1e-9 || v > one.q.hi + 1e-9).filter((h) => !used.has(h.typed)),
    /* A run of turns may be told in more than two stretches: before, during and after. */ more = turn
      ? scored.slice(1).reduce<typeof scored>(
          (a, c) => {
            const typed = new Set(a.flatMap((q) => q.hit.map((h) => h.typed)));
            return a.length < 4 && a.every((q) => c.q.lo > q.q.hi || c.q.hi < q.q.lo) && c.hit.some((h) => !typed.has(h.typed)) ? [...a, c] : a;
          },
          [one],
        )
      : [],
    both =
      more.length > 2
        ? [...more].sort((a, b) => a.q.lo - b.q.lo)
        : two && !others.length
          ? [one, two].sort((a, b) => a.q.lo - b.q.lo)
          : others.length
            ? [one, { q: rest, hit: others }]
            : [one];
  // Of nights 1 to 30, all but nights 16 to 30 are nights 1 to 15: one stretch like the other, with a line and a number of its own.
  const at = both.findIndex((b) => b.q.rest),
    outer = turn && at >= 0 ? X.filter((v) => v < one.q.lo - 1e-9 || v > one.q.hi + 1e-9) : [];
  if (outer.length && (outer.every((v) => v < one.q.lo) || outer.every((v) => v > one.q.hi))) {
    const [a, b] = [Math.min(...outer), Math.max(...outer)];
    both[at] = { ...both[at]!, q: { lo: a, hi: b, name: `${manyTurns(turn!)} ${a} to ${b}` } };
    both.sort((p, q) => p.q.lo - q.q.lo);
  }
  return {
    bands: both.map((b) => b.q),
    counts: [...new Set(both.flatMap((b) => b.hit.filter((h) => h.counted).map((h) => h.part)))],
    said: both.flatMap((b, band) => b.hit.map((h) => ({ part: h.part, band, dp: h.dp }))),
  };
}
