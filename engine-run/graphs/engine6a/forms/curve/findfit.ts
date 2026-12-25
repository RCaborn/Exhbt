import { kept, has, low } from "../kit";
import { crossing, filter, fits, type Curve, type Family } from "./model";
import { figures, heard, perSo, spokenOf } from "./saidfit";
import { saysOf, type P, type Say } from "./shared";
import { heading, leftOut, mentioned, yards, type Yard } from "./worked";
import type { Col } from "../../table";
import type { Material, Table } from "../types";

/**
 * The fit a write-up speaks of, found again. For every shape it names, each column (or number worked out from columns) is fitted along each other one, whole and for each
 * group, with and without the readings it says were left out, in each way people fit that shape. One is taken when enough of its numbers are the write-up's own, said in
 * the words such numbers go by. The figures that have to match grow with how many ways were tried, so that luck doesn't draw a curve.
 */
export type Dot = { x: number; y: number; g: number; row: number; out?: string };
export type Told1 = { key: string; g: number; dp: number; w: Say; n?: number; word?: string };
export type Found = {
  t: Table;
  fam: Family;
  how: string;
  x: Col;
  y: Yard;
  names: string[];
  byCol?: string;
  dots: Dot[];
  kelvins: boolean;
  told: Told1[];
  score: number;
  f0?: number;
  q?: number;
  high?: boolean;
  econ?: number;
  /** The gain the cut-off is counted 3 dB down from. */ flat?: number;
  /** The readings lie so near the curve that one two-figure number of it is enough to know it by. */ close?: boolean;
};

/** One number a fit gives, and the words a write-up gives it in. */
export type Read = { key: string; v: number; re: RegExp; least?: number; dp?: number; not?: RegExp };
const HALF = /\bhal(?:f|v\w+)|\bdoubl\w+|\bt\s?(?:1\/2|\u00bd)/i,
  R2 = /\b(?:r\s?[- ]?squared|r\u00b2|r\s?\^?2)\b[^.;]{0,24}$/i;
export function readsOf(f: Family, c: Curve): Read[] {
  const p = c.par,
    r2: Read[] =
      f === "filt"
        ? []
        : [
            { key: "r2", v: c.r2, re: R2, dp: 2 },
            { key: "r2", v: c.plain, re: R2, dp: 2 },
          ];
  if (f === "straight")
    return [
      {
        key: "r",
        v: p.r ?? NaN,
        re: /\b(?:r|correlat\w+|Pearson\w*)\b(?!\s?(?:-?squared|\u00b2|\^?2\b))[^.;]{0,50}$/i,
        dp: 2,
        not: /squared|\u00b2|\^\s?2/i,
      },
      { key: "cross", v: p.a!, re: /\bintercept\b|\bcrosses\b/i },
      ...r2,
    ];
  if (f === "exp")
    return [
      { key: "half", v: Math.LN2 / Math.abs(p.k!), re: HALF, least: 1 },
      {
        key: "k",
        v: Math.abs(p.k!),
        re: /\b(?:constant|coefficient|mu|k|lambda|rate|slope|gradient)\b[^.;]{0,30}$|[\u03bc\u00b5\u03bb][^.;]{0,12}$/i,
      },
      { key: "tau", v: 1 / Math.abs(p.k!), re: /\btime constant\b|\bmean life|\blength\b|\btau\b|\u03c4/i },
      { key: "each", v: 100 * Math.abs(Math.exp(-p.k!) - 1), re: /%|per ?cent/i },
      { key: "from", v: p.a!, re: /\binitial\b|\bstart\w*|\bintercept\b/i },
      ...r2,
    ];
  if (f === "power") return [{ key: "n", v: p.n!, re: /\bexponent\b|\bpower\b|\bslope\b|\bgradient\b|\bscal\w+/i }, ...r2];
  if (f === "arr")
    return [
      { key: "ea", v: p.ea!, re: /\bactivation energy\b|\bE_?a\b|\bbarrier\b/i },
      { key: "se", v: p.se!, re: /\berror\b|\u00b1|\buncertaint/i },
      ...r2,
    ];
  if (f === "quad")
    return [
      { key: "at", v: p.at!, re: /\bpeak\w*|\bmaxim\w+|\bminim\w+|\boptim\w+|\bbest\b|\bturning\b|\bhighest\b|\blowest\b|\btop\b/i },
      { key: "top", v: p.top!, re: /\bpeak\w*|\bmaxim\w+|\bminim\w+|\bgiving\b|\bhighest\b|\blowest\b|\btop\b/i },
      ...r2,
    ];
  if (f === "sat")
    return [
      { key: "km", v: p.km!, re: /\bK_?(?:m|s|d|M|app)\b|\bhalf\b|\bconstant\b/ },
      { key: "top", v: p.top!, re: /\bV_?max\b|\bmaxim\w+|\bcapacity\b|\bplateau\b|\bq_?m(?:ax)?\b|\btop\b|\bsaturat\w+/i },
      ...r2,
    ];
  if (f === "sig")
    return [
      { key: "mid", v: p.mid!, re: /\b[EILG][CD]_?50\b|\bmid-?point\b|\bhalf\w*|\binflec\w+|\bthreshold\b/i },
      { key: "hill", v: p.hill ?? NaN, re: /\bHill\b|\bslope\b/i },
      { key: "rate", v: p.rate ?? NaN, re: /\brate\b|\bconstant\b/i },
      { key: "top", v: p.top!, re: /\bmaxim\w+|\bcapacity\b|\bplateau\b|\btop\b|\bceiling\b/i },
      ...r2,
    ];
  if (f === "rise")
    return [
      { key: "tau", v: p.tau!, re: /\btime constant\b|\btau\b|\u03c4/i },
      { key: "top", v: p.top!, re: /\bmaxim\w+|\bplateau\b|\bfinal\b|\bsettle\w*|\bsteady\b|\blevel\w* (?:off|out)\b/i },
      ...r2,
    ];
  if (f === "log") return [{ key: "n", v: p.b!, re: /\bslope\b|\bgradient\b|\bcoefficient\b/i }, ...r2];
  return [];
}
/** The numbers that are the fit's own. The rest (R squared) say how well it went and could stand beside many. */
export const MAIN = new Set(["per", "half", "k", "tau", "n", "ea", "at", "top", "km", "mid", "tau", "cut", "design", "r"]);

/** How much work a search may take, counted in readings gone through and never in seconds, so that a busy machine finds what an idle one does. */
const DONE = new WeakMap<object, Found[]>(),
  MOST = 40_000,
  WORK: Partial<Record<Family, number>> = { sat: 60, sig: 200, rise: 60, exp: 25, power: 25 };
export function fittedIn(m: Material): Found[] {
  const key = m.sentences;
  if (DONE.has(key)) return DONE.get(key)!;
  const text = m.wrote ?? m.text,
    fams = spokenOf(text),
    out: Found[] = [];
  DONE.set(key, out);
  if (!fams.length) return out;
  const says = saysOf(m);
  let work = 0;
  for (const t of m.tables) {
    work = 0; // each table has its own share, so a long one can't use up a short one's
    if (t.made || t.n < 4 || t.n > 6000) continue;
    const Y0 = yards(t, m),
      items = new Set(Y0.filter((y) => y.ends).flatMap((y) => y.of)),
      Y = Y0.filter((y) => y.of.length > 1 || !items.has(y.of[0]!)),
      few = t.cols.length <= 6,
      told1 = (c: Col) => few || mentioned(c, m),
      xs = t.cols.filter(
        (c) => !c.made && !!c.num && c.type !== "date" && !items.has(c) && told1(c) && new Set([...c.num].filter((v) => !Number.isNaN(v))).size >= 4,
      ),
      gone = leftOut(t, m, says),
      all = Array.from({ length: t.n }, (_, i) => i),
      by = t.cols.filter(
        (c) => !c.made && !items.has(c) && told1(c) && !!c.levels && c.levels.length >= 2 && c.levels.length <= 6 && c.type === "group",
      );
    let tries = 0;
    const got: Found[] = [];
    const outs = [new Map(gone.map((q) => [q.row, q.why])), ...(gone.length ? [new Map<number, string>()] : [])];
    /** A set of readings fitted every way, and what of it the write-up says. */
    const attempt = (fam: Family, x: Col, y: Yard, dots: Dot[], names: string[], byCol?: string): void => {
      const live = dots.filter((d) => !d.out),
        sets = names.length ? names.map((_, g) => live.filter((d) => d.g === g)) : [live],
        kelvins = x.unit === "K" || live.every((d) => d.x > 200);
      if (sets.some((s) => s.length < 4) || (live.length > 2500 && !["straight", "exp", "quad", "power", "log", "arr"].includes(fam))) return;
      work += live.length * (WORK[fam] ?? 1) + 60;
      const ways = sets.map((s) =>
        fits(
          fam,
          s.map((d): P => [d.x, d.y]),
          kelvins,
        ),
      );
      for (const how of new Set(ways.flatMap((w) => w.map((c) => c.how)))) {
        tries++;
        const cs = ways.map((w) => w.find((c) => c.how === how));
        if (cs.some((c) => !c)) continue;
        const told: Told1[] = [],
          used = new Set<Say>();
        let econ: number | undefined;
        cs.forEach((c, g) => {
          if (fam === "arr" && c!.par.ea! < 0) return;
          const close1 = readsOf(fam, c!).some(
              (r) =>
                MAIN.has(r.key) &&
                says.some((w) => figures(w.text) >= 3 && Math.abs(Math.abs(r.v) - Math.abs(w.bare ?? w.v)) <= 0.01 * Math.abs(r.v)),
            ),
            rounded = close1 ? slackOf(fam, how, sets[g]!, kelvins, y) : new Map<string, number>();
          for (const r of readsOf(fam, c!)) {
            const w =
              heard(says, r.v, r.re, { least: r.least ?? 2, dp: r.dp, not: r.not }) ??
              (rounded.has(r.key)
                ? heard(says, r.v, r.re, { least: 3, dp: r.dp, not: r.not, slack: Math.min(rounded.get(r.key)!, 0.01 * Math.abs(r.v)) })
                : undefined);
            if (w && !used.has(w) && !told.some((q) => q.key === r.key && q.g === g)) {
              used.add(w);
              told.push({ key: r.key, g, dp: w.dp + (w.bare !== undefined ? 6 : 0), w });
            }
          }
          if (fam === "straight")
            for (const q of perSo(says, c!.par.b!, clockOf1(heading(x, m)))
              .filter((q) => !used.has(q.w))
              .slice(0, 2)) {
              used.add(q.w);
              told.push({ key: "per", g, dp: q.w.dp, w: q.w, n: q.n, word: q.word });
            }
          // The rate past which more isn't worth what it costs: where the curve climbs by no more than the break-even the write-up gives.
          if (fam === "quad" && c!.par.c! < 0)
            for (const w of says) {
              if (!/\boptim\w+|\bbreak-?even\b|\bworth\b|\bprofit\w*/i.test(w.s) || told.some((q) => q.w === w || q.key === "econ")) continue;
              const ratio = says
                .filter((r) => r !== w && Math.abs(r.k - w.k) <= 1 && /\bratio\b|\bbreak-?even\b|\bfor each\b|\bprice\b/i.test(r.s) && r.v > 0)
                .flatMap((r) => [1, 0.001, 1000, 0.01, 0.1].map((k) => r.v * k))
                .find(
                  (v) =>
                    figures(w.text) >= 2 &&
                    Math.abs((v - c!.par.b!) / (2 * c!.par.c!) - w.v) <= 0.5 * 10 ** -w.dp + 0.02 * Math.abs(w.v) * (w.dp ? 0 : 0.2),
                );
              if (ratio) {
                econ = ratio;
                used.add(w);
                told.push({ key: "econ", g, dp: w.dp, w });
              }
            }
        });
        const main = told.filter((q) => MAIN.has(q.key));
        if (!main.length || (names.length && new Set(main.map((q) => q.g)).size < Math.min(names.length, 2))) continue;
        // A worked-out column has more to answer for: its own average, spread and ends are looked for as well.
        const V = live.map((d) => d.y).sort((a, b) => a - b),
          mean = V.reduce((a, b) => a + b, 0) / V.length,
          sd = Math.sqrt(V.reduce((n, v) => n + (v - mean) ** 2, 0) / (V.length - 1)),
          about =
            y.of.length > 1
              ? ([
                  [mean, /\bmean\b|\baverage\b/i],
                  [sd, /\bSD\b|\bstandard deviation\b/i],
                  [V[0]!, /\bfrom\b|\brang\w+|\blowest\b/i],
                  [V.at(-1)!, /\bto\b|\brang\w+|\bhighest\b/i],
                ] as [number, RegExp][])
              : [],
          extra = about.reduce((n, [v, re]) => {
            const w = heard(says, v, re, { least: 2 });
            return n + (w && !used.has(w) ? figures(w.text) : 0);
          }, 0),
          figs = told.reduce((n, q) => n + figures(q.w.text), 0);
        got.push({
          t,
          fam,
          how,
          x,
          y,
          names,
          ...(byCol ? { byCol } : {}),
          dots,
          kelvins,
          told,
          score: figs + extra * 0.5,
          close: cs.every((c) => c!.r2 >= 0.9),
          ...(econ !== undefined ? { econ } : {}),
        });
      }
    };
    const dotsOf = (x: Col, y: Yard, gone1: Map<number, string>, g: (i: number) => number): Dot[] =>
      all.flatMap((i) =>
        has(x, i) && y.vals[i] !== null && g(i) >= 0
          ? [{ x: x.num![i]!, y: y.vals[i]!, g: g(i), row: i, ...(gone1.has(i) ? { out: gone1.get(i) || "left out" } : {}) }]
          : [],
      );
    for (const fam of fams)
      for (const x of xs) {
        if (fam === "arr" && !((x.unit && /^(?:\u00b0?C|K)$/.test(x.unit)) || /\btemp|^T\b/i.test(x.name))) continue;
        if (fam === "filt") {
          const f = filterOf(t, x, Y, says, text);
          if (f) got.push(f);
          continue;
        }
        for (const y of Y) {
          if (y.of.includes(x) || work > MOST) continue;
          for (const gone1 of outs) {
            const plain = dotsOf(x, y, gone1, () => 0);
            if (plain.length < 4) continue;
            attempt(fam, x, y, plain, []);
            for (const c of by) {
              if (c === x || y.of.includes(c)) continue;
              attempt(
                fam,
                x,
                y,
                dotsOf(x, y, gone1, (i) => c.lv![i]!),
                setNames(c, m),
                c.name,
              );
            }
          }
        }
        // One column for each group: "Time, Bare, Lagged, Foil".
        const wide = Y.filter((y) => y.of.length === 1 && y.of[0] !== x && y.of[0]!.type === "number"),
          like = wide.filter((y) => y.unit === wide[0]?.unit);
        if (fam !== "straight" && like.length >= 2 && like.length <= 6 && xs.indexOf(x) === 0)
          for (const gone1 of outs)
            attempt(
              fam,
              x,
              {
                ...like[0]!,
                name:
                  sharedName(like.map((y) => y.name)) === "Reading" && /^(?:\u00b0[CF]|K)\b/.test(like[0]!.unit ?? "")
                    ? "Temperature"
                    : sharedName(like.map((y) => y.name)),
              },
              like.flatMap((y, g) => dotsOf(x, y, gone1, () => g)),
              like.map((y) => y.name.replace(sharedName(like.map((q) => q.name)), "").trim() || y.name),
            );
      }
    out.push(...got.filter((f) => f.score >= 3 + Math.log10(Math.max(1, tries / 8)) - (f.told.length > 1 ? 0.5 : 0) - (f.close ? 1 : 0)));
  }
  // The one with the most of the write-up's figures, on the readings themselves rather than on averages of them.
  out.sort((a, b) => b.score - a.score || b.dots.length - a.dots.length || a.told.length - b.told.length);
  return out;
}
const sharedName = (n: string[]): string => {
  let k = 0;
  while (n.every((s) => s[k] !== undefined && s[k] === n[0]![k])) k++;
  const s = n[0]!
    .slice(0, k)
    .replace(/\s*\S*$/, "")
    .trim();
  return s.length > 2 ? s : "Reading";
};
/**
 * How far a fit's numbers can move because a small table prints its readings rounded: each reading is shifted by half its last place in turn. The student fitted the
 * numbers before they were rounded, so 61.4 from the table and the 61.3 they give are the same fit. Only for a few readings, and never for a file's own.
 */
function slackOf(f: Family, how: string, s: Dot[], kelvins: boolean, y: Yard): Map<string, number> {
  const out = new Map<string, number>();
  if (s.length > 16 || y.of.length > 1 || f === "straight" || f === "filt") return out;
  const pts = s.map((d): P => [d.x, d.y]),
    at = (p: P[]) => fits(f, p, kelvins).find((c) => c.how === how),
    base = at(pts);
  if (!base) return out;
  const was = readsOf(f, base);
  for (let i = 0; i < pts.length; i++) {
    const c = at(pts.map((p, k) => (k === i ? [p[0], p[1] + 0.5 * 10 ** -y.dp] : p)));
    if (c)
      readsOf(f, c).forEach((r, k) => {
        if (r.key !== "r2" && Number.isFinite(r.v - was[k]!.v)) out.set(r.key, (out.get(r.key) ?? 0) + Math.abs(r.v - was[k]!.v));
      });
  }
  return out;
}
const clockOf1 = (h: { name: string; unit?: string }): string | undefined =>
  h.unit ?? (/^minutes\b/i.test(h.name) ? "min" : /^hours\b/i.test(h.name) ? "h" : /^seconds\b/i.test(h.name) ? "s" : undefined);
/** Groups that are amounts, in words: "no phosphate" and "2 mM phosphate". */
function setNames(c: Col, m: Material): string[] {
  const h = heading(c, m);
  return c.levels!.map((l) =>
    /^\d+(?:\.\d+)?$/.test(l) ? (Number(l) === 0 ? `No ${low(h.name)}` : `${l}${h.unit ? ` ${h.unit}` : ""} ${low(h.name)}`) : l,
  );
}

/** Where measured gains cross a height, on the straight between two readings, by frequency or by its logarithm. */
export function met(pts: readonly P[], y: number, log: boolean): number | null {
  const s = [...pts].sort((a, b) => a[0] - b[0]);
  for (let k = 1; k < s.length; k++) {
    const [x0, y0] = s[k - 1]!,
      [x1, y1] = s[k]!;
    if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1 && x0 > 0) {
      const u = (y - y0) / (y1 - y0);
      return log ? x0 * (x1 / x0) ** u : x0 + u * (x1 - x0);
    }
  }
  return null;
}
/** A filter's measured gains beside the curve its parts should give. The cut-off read between the readings and the calculated one both have to be the write-up's. */
function filterOf(t: Table, x: Col, Y: Yard[], says: readonly Say[], text: string): Found | null {
  if (!/^k?hz$/i.test(x.unit ?? "") || !/\btheor\w+|\bcalculat\w+|\bexpected\b|\bpredict\w+|\bdesign\w*/i.test(text)) return null;
  const CUT = /(?:-|\u2212|\u2013)\s?3\s?dB\b|\bcut-?off\b|\bcorner\b/i,
    khz = (w: Say) => (/^khz$/i.test(w.unit ?? "") !== /^khz$/i.test(x.unit!) ? (/^khz$/i.test(x.unit!) ? 0.001 : 1000) : 1),
    hz = says.filter((w) => /^k?hz$/i.test(w.unit ?? ""));
  for (const y of Y) {
    if (y.unit !== "dB") continue;
    const dots = kept(t)
      .flatMap((i): Dot[] => (has(x, i) && y.vals[i] !== null ? [{ x: x.num![i]!, y: y.vals[i]!, g: 0, row: i }] : []))
      .filter((d) => d.x > 0);
    if (dots.length < 6) continue;
    const pts = dots.map((d): P => [d.x, d.y]),
      sorted = [...pts].sort((a, b) => a[0] - b[0]),
      high = sorted[0]![1] < sorted.at(-1)![1] - 6;
    const low3 = high ? [...sorted].reverse() : sorted,
      flat = [0, low3[0]![1], (low3[0]![1] + low3[1]![1] + low3[2]![1]) / 3, Math.max(...pts.map((p) => p[1]))],
      read = flat.flatMap((at) =>
        [true, false].flatMap((log) => {
          const v = met(pts, at - 3, log);
          return v === null ? [] : [{ v, log, at }];
        }),
      ),
      cut = read.flatMap((r) => {
        const w = heard(says, r.v / 1, CUT, { least: 2, before: 110 });
        return w ? [{ ...r, w }] : [];
      })[0];
    if (!cut) continue;
    const Q = says.filter((w) => /\bQ\b[^.;]{0,14}$/.test(w.s.slice(0, w.at)) && w.v > 0 && w.v < 50);
    for (const w of hz) {
      if (w === cut.w) continue;
      const f = w.v * khz(w);
      for (const q of [...Q, undefined]) {
        const goal = q
          ? [...hz]
              .sort((a, b) => figures(b.text) - figures(a.text))
              .filter((g) => g !== cut.w && g !== w && CUT.test(g.s.slice(Math.max(0, g.at - 110), g.end + 30)))
          : [w];
        for (const g of goal) {
          const want = g.v * khz(g);
          if (figures(g.text) < 2 || !CUT.test(g.s) || (!q && !/\bcalculat\w+|\btheor\w+|\bexpected\b|\bdesign\w*|\bpredict\w+/i.test(g.s))) continue;
          if (!q) return done(f, undefined, g);
          for (let k = -5; k <= 5; k++) {
            const q1 = q.v + (k / 10) * 10 ** -q.dp,
              c = crossing(filter(f, q1), -3.0103, f / 50, f * 50);
            if (c && Math.abs(c - want) <= Math.max(0.6 * 10 ** -g.dp, want * 0.0006)) return done(f, q1, g);
          }
        }
      }
    }
    function done(f0: number, q: number | undefined, g: Say): Found {
      return {
        t,
        fam: "filt",
        how: cut!.log ? "log" : "plain",
        x,
        y,
        names: [],
        dots,
        kelvins: false,
        told: [
          { key: "cut", g: 0, dp: cut!.w.dp, w: cut!.w },
          { key: "design", g: 0, dp: g.dp, w: g },
        ],
        score: figures(cut!.w.text) + figures(g.text),
        f0,
        flat: cut!.at,
        ...(q ? { q } : {}),
        ...(high ? { high } : {}),
      };
    }
  }
  return null;
}
