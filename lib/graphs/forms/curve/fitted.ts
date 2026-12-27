import {
  cap,
  dark,
  dots as rings,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  leftAxis,
  low,
  made as column,
  near,
  nice,
  number,
  plural,
  r1,
  say,
  scale,
  set,
  tickSize,
  ticks,
  titleOf,
  under,
  word,
  EDGE,
  LEAD,
  type Axis,
  inTitle,
} from "../kit";
import { leftRoom, nameRoom } from "@/components/graphs/draw/plane";
import { decadeTicks, logTicks, startsAt, withPlaces } from "@/components/graphs/draw/scale";
import { plainName } from "../../num";
import { crossing, filter, fits, kelvin, type Curve, type Family } from "./model";
import { fittedIn, met, readsOf, type Found } from "./findfit";
import { spokenOf } from "./saidfit";
import { heading } from "./worked";
import { answers, bare, joined, pin, specks, wordsBy, type Kind, type P } from "./shared";
import type { Copied, Form, Graph, Made, Material, Offer, Paper, Scene, Table, Vouched } from "../types";
import type { PlotData } from "../../recipe";

/**
 * The readings with the student's own curve through them, and the place on it the project was after: what halves it, the best rate, the amount that gives half the top speed.
 * The curve is fitted again here from the readings (model.ts) and is only ever drawn where it gave the write-up's own numbers back (findfit.ts).
 */
const rowsMost = 6000;

/* ---------------- asking the graph ---------------- */

type Dot = { x: number; y: number; i: number };
type Lot = { k: number; name: string; on: Dot[]; off: Dot[]; c: Curve | null };
const LOTS = new WeakMap<Graph, Lot[]>(),
  famOf = (g: Graph) => set(g, "fam", "straight") as Family;
function lotsOf(g: Graph): Lot[] {
  const had = LOTS.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    out = g.val("out"),
    by = g.col("by"),
    fam = famOf(g),
    how = set(g, "how", "ols"),
    names = by?.levels ?? [""],
    res = names.map((name, k): Lot => {
      const all = X.flatMap((x, i) => (x !== null && Y[i] !== null && Y[i] !== undefined && (!by || by.v![i] === k) ? [{ x, y: Y[i]!, i }] : [])),
        on = all.filter((d) => !out[d.i]),
        pts = on.map((d): P => [d.x, d.y]);
      let c: Curve | null = null;
      if (fam === "filt") {
        const f0 = set(g, "f0", 0),
          q = set(g, "q", 0) || undefined,
          f = filter(f0, q);
        if (f0 && on.length > 2) {
          const fn = set(g, "high", false) ? (x: number) => f((f0 * f0) / x) : f;
          c = { fn, par: {}, r2: 1, plain: 1, how };
        }
      } else c = fits(fam, pts, set(g, "kelvins", false)).find((q) => q.how === how) ?? null;
      return { k, name, on, off: all.filter((d) => out[d.i]), c };
    });
  LOTS.set(g, res);
  return res;
}
/** The fit's own number, moved by no more than the rounding of the readings where the student fitted them before they were rounded. */
function valueOf(g: Graph, l: Lot, key: string): number | null {
  const c = l.c;
  if (!c) return null;
  const at = set<string[]>(g, "keys", []).indexOf(`${key}:${l.k}`),
    off = at < 0 ? 0 : (set<number[]>(g, "offs", [])[at] ?? 0);
  let v: number | null | undefined;
  if (key === "econ") v = c.par.c! < 0 ? (set(g, "econ", 0) - c.par.b!) / (2 * c.par.c!) : null;
  else if (key === "per") v = c.par.b! * set(g, "per", 1);
  else if (key === "cut")
    v = met(
      l.on.map((d): P => [d.x, d.y]),
      set(g, "flat", 0) - 3,
      set(g, "how", "log") === "log",
    );
  else if (key === "design") {
    const f0 = set(g, "f0", 1);
    v = crossing(c.fn, -3.0103, f0 / 50, f0 * 50);
  } else v = readsOf(famOf(g), c).find((r) => r.key === key)?.v;
  return v === null || v === undefined || !Number.isFinite(v) ? null : v + off;
}
/** As many decimals as the write-up gives a number, or three figures of it. */
const short = (v: number): string =>
  number(v, Math.max(0, Math.min(6, 2 - Math.floor(Math.log10(Math.abs(v) || 1)))))
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
const dpOf = (g: Graph, l: Lot, key: string, v: number): number => {
  const at = set<string[]>(g, "keys", []).indexOf(`${key}:${l.k}`);
  if (at >= 0) return set<number[]>(g, "dps", [])[at] ?? 0;
  const own = set<string[]>(g, "keys", []).findIndex((k) => k.startsWith(`${key}:`));
  return own >= 0 ? (set<number[]>(g, "dps", [])[own] ?? 0) : Math.min(6, Math.max(0, 1 - Math.floor(Math.log10(Math.abs(v) || 1))));
};
const print = (g: Graph, l: Lot, key: string, unit?: string): string => {
  const v = valueOf(g, l, key);
  return v === null ? "" : say(v, dpOf(g, l, key, v), unit);
};
const heardAt = (g: Graph, key: string): boolean => set<string[]>(g, "keys", []).some((k) => k.startsWith(`${key}:`));
/** "Day" heads a clock with no unit of its own: what is read off it is still in days. */
const ux = (g: Graph): string | undefined => {
    const u = g.col("x")?.unit;
    if (u) return u;
    const w = /^(day|week|month|year|hour|minute|second)s?$/i.exec(g.name("x"))?.[1];
    return w ? `${w.toLowerCase()}s` : undefined;
  },
  uy = (g: Graph) => g.col("y")?.unit;
/** Where along the bottom each shape's finding stands. */
const SPOT: Partial<Record<Family, string>> = { exp: "half", sat: "km", sig: "mid", rise: "tau" };
const spotOf = (g: Graph, l: Lot): P | null => {
  const key = SPOT[famOf(g)],
    v = key ? valueOf(g, l, key) : null;
  if (v === null || !l.c) return null;
  const from = famOf(g) === "exp" ? Math.min(...l.on.map((d) => d.x)) : 0;
  return [from + v, l.c.fn(from + v)];
};
const several = (g: Graph) => lotsOf(g).length > 1;
/** The dark one of several: those the title names, or the one furthest along. */
function hot(g: Graph): number[] {
  const L = lotsOf(g);
  if (L.length < 2) return [0];
  const t = titleOf(g).toLowerCase(),
    named = new Set(dark(g, "by").map((i) => g.col("by")!.v![i]!)),
    by = L.filter((l) => named.has(l.k) || t.includes(l.name.toLowerCase()));
  if (by.length && by.length < L.length) return by.map((l) => l.k);
  const at = L.map((l) => ({ k: l.k, v: SPOT[famOf(g)] ? (valueOf(g, l, SPOT[famOf(g)]!) ?? 0) : Math.abs(l.c?.par.b ?? 0) })).sort(
    (a, b) => b.v - a.v,
  );
  return [at[0]!.k];
}
const yWord = (g: Graph) =>
    low(
      g
        .name("y")
        .replace(/,.*$/, "")
        .replace(/\s\(.*$/, ""),
    ),
  xWord = (g: Graph) =>
    low(
      g
        .name("x")
        .replace(/,.*$/, "")
        .replace(/\s\(.*$/, ""),
    );
/** How far up a thing goes for ten degrees more, from the middle of the readings. */
const tenMore = (g: Graph, l: Lot): number | null => {
  if (!l.c || l.on.length < 2) return null;
  const X = l.on.map((d) => d.x),
    m = (Math.min(...X) + Math.max(...X)) / 2,
    v = l.c.fn(m + 5) / l.c.fn(m - 5);
  return Number.isFinite(v) ? v : null;
};
const falls = (l: Lot): boolean => {
  const X = l.on.map((d) => d.x);
  return !!l.c && l.c.fn(Math.max(...X)) < l.c.fn(Math.min(...X));
};

/** The finding in a big number and a few words: "6.2 mm" and "of it halves the rate". */
function loud(g: Graph, l: Lot): { big: string; words: string; more?: string } | null {
  const f = famOf(g),
    p = l.c?.par;
  if (!p) return null;
  const u = ux(g),
    v = uy(g) === "%" || (!uy(g) && set<number[]>(g, "ends", []).length === 2) ? "points" : uy(g),
    thing = xWord(g).replace(/\s(?:thickness|depth|time|temperature)$/, ""),
    clock1 = /^(?:s|min|h|days?|weeks?|months?|years?|hours?|minutes?|seconds?)$/.test(u ?? "");
  if (f === "exp") return { big: print(g, l, "half", u), words: `${clock1 ? "" : `more ${thing} `}${p.k! > 0 ? "halves it" : "doubles it"}` };
  if (f === "quad")
    return heardAt(g, "econ")
      ? { big: print(g, l, "econ", u), words: set(g, "econWord", "best value") }
      : { big: print(g, l, "at", u), words: p.c! < 0 ? "the peak" : "the lowest point" };
  if (f === "arr") return { big: print(g, l, "ea", "kJ/mol"), words: "activation energy, from the slope" };
  if (f === "sat") return { big: print(g, l, "km", u), words: `gives half the top ${yWord(g)}` };
  if (f === "sig") return { big: print(g, l, "mid", u), words: "the half-way point" };
  if (f === "rise") return { big: print(g, l, "tau", u), words: "to get 63% of the way" };
  if (f === "power")
    return {
      big: `${number(2 ** p.n!, 2 ** p.n! < 10 ? 1 : 0)}\u00d7`,
      words: `as much when ${xWord(g)} doubles`,
      more: `exponent ${print(g, l, "n")}`,
    };
  if (f === "filt") return { big: print(g, l, "cut", u), words: "the measured cut-off", more: `${print(g, l, "design", u)} calculated` };
  const r = valueOf(g, l, "r"),
    more = heardAt(g, "r") && r !== null ? `r = ${print(g, l, "r")}` : undefined;
  if (f === "straight" && heardAt(g, "per")) {
    const w = valueOf(g, l, "per")!,
      n = set(g, "per", 1),
      as = set(g, "perWord", ""),
      clock = /^(?:hour|minute|day|week)s?$/i.test(as);
    return {
      big: say(Math.abs(w), dpOf(g, l, "per", w), v),
      words: `${w < 0 ? "lower" : "higher"} for every ${clock ? `extra ${as.toLowerCase()}` : `${n === 1 ? "" : `${number(n, 0)} `}${n === 1 && !u ? "one" : u === "%" ? "points" : (u ?? "")}${n === 1 && u && u !== "%" ? "" : " more"}`.trim()}${u === "%" ? ` ${xWord(g)}` : /* No unit is known, so it says one more of what. */ u || clock ? "" : ` of ${xWord(g)}`}`,
      ...(more ? { more } : {}),
    };
  }
  if (more) return { big: more, words: falls(l) ? "it falls as the other rises" : "they rise together" };
  return heardAt(g, "r2") ? { big: `R\u00b2 ${number(l.c!.r2, 2)}`, words: "how near the line they lie, out of 1" } : null;
}

/** The numbers of the fit that say what `loud` says: where the title gives one of them, that one stays large. */
const OWN: Record<Family, RegExp> = {
  straight: /^(?:per|perunit|r|r2)(?:part)?(?::|$)/,
  exp: /^(?:half|k|rate|each)(?:part)?:/,
  quad: /^(?:at|econ|top)(?:part)?:/,
  arr: /^(?:ea:|ten$)/,
  sat: /^(?:km|top|half)(?:part)?:|^(?:times2?|gap)$/,
  sig: /^(?:mid|top|half)(?:part)?:|^(?:times2?|gap)$/,
  rise: /^(?:tau|top)(?:part)?:|^part63$/,
  power: /^(?:n:|twice$)/,
  filt: /^(?:cut|design)(?:part)?:|^off(?:hz)?$/,
  log: /^(?:per|perunit|r|r2|k|n)(?:part)?(?::|$)/,
};
/**
 * "Current rose 13 to 112 mA", "4.9 times faster from 20.1 to 40.1": a title about the readings at the two ends, or how many times one is the other, and not about a
 * number of the fit. Those are then the large ones, and what the fit gives stands beside its line in the letters of any other word.
 */
function byEnds(g: Graph): { first: boolean; last: boolean; times: boolean } | null {
  const keys = (g.r.facts ?? []).filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? ""),
    has = (k: RegExp) => keys.some((q) => k.test(q));
  if (several(g) || has(OWN[famOf(g)]) || !has(/^(?:first|last|ratiox?):/)) return null;
  return { first: has(/^first:/), last: has(/^last:/), times: has(/^ratiox?:/) };
}

/* ---------------- making it ---------------- */

const NOUNS =
  /^(?:people|students|adults|children|participants|patients|respondents|runners|teachers|users|plants|wards|homes|trees|sites|cells|plots|samples|households|days|schools)$/i;
/** What one dot is: the row's own name in the file, or the noun the write-up counts them by. */
function dotNames(t: Table, m: Material, n: number): [string, string] {
  const own = (t.rowName ?? "").toLowerCase();
  if (own && !/^(?:row|line|rate|frequency|reading|value|concentration|dose|thickness|time|depth|distance)$|id$|\d/.test(own) && own.length > 2)
    return [own, plural(own, 2)];
  const text = m.wrote ?? m.text;
  for (const q of text.matchAll(/\b(\d[\d,]*)\s+([a-z]+)\b/gi)) {
    const v = Number(q[1]!.replace(/,/g, ""));
    if (v >= n && v <= n * 1.1 + 1 && NOUNS.test(q[2]!)) {
      const w = q[2]!.toLowerCase();
      return [w === "people" ? "person" : w === "children" ? "child" : w.replace(/s$/, ""), w];
    }
  }
  return ["reading", "readings"];
}
const LINEAR: Record<Family, string> = {
  straight: "straight line",
  exp: "curve",
  arr: "line",
  power: "curve",
  quad: "curve",
  sat: "curve",
  sig: "curve",
  log: "curve",
  rise: "curve",
  filt: "calculated curve",
};
/** What an offer says: the readings, the curve, and the number it was fitted for, which the title is then likely to give. */
function saysOffer(f: Found, m: Material): string {
  const pick = ["econ", "ea", "per", "cut", SPOT[f.fam], "at", "n", "r"],
    h = pick.flatMap((k) => f.told.filter((q) => q.key === k))[0] ?? f.told[0]!,
    name = (n: string) =>
      low(n.replace(/,.*$/, "").replace(/\s\(.*$/, ""))
        .split(" ")
        .slice(0, 4)
        .join(" "),
    x = name(heading(f.x, m).name),
    y = name(f.y.name),
    text = h.w.text;
  if (f.fam === "filt") return "measured gain beside the calculated curve, and where each one cuts off";
  if (f.names.length > 1) {
    const key = SPOT[f.fam],
      both = f.told.filter((q) => q.key === key).map((q) => q.w.text);
    return `every ${y} with the fitted curves${both.length > 1 ? `, half-way at ${both.join(" and ")}` : ""}`;
  }
  const tail: Record<Family, string> = {
    exp: `the ${text} that halves it`,
    quad: `the best ${x}, ${text}`,
    arr: `the activation energy, ${text}`,
    sat: `the half-way ${x}, ${text}`,
    sig: `the half-way ${x}, ${text}`,
    rise: `the time constant, ${text}`,
    power: `its exponent, ${text}`,
    straight:
      h.key === "per"
        ? `the change, ${text} for every ${h.n && h.n !== 1 && !/^(?:hour|day|week)/i.test(h.word ?? "") ? `${number(h.n, 0)} ` : ""}${h.word || "one"}`
        : `how closely it follows ${x}`,
    log: "its slope",
    filt: "",
  };
  return `every ${y} with the fitted ${LINEAR[f.fam]}, and ${tail[f.fam]}`;
}

/**
 * An answer that copied what was fitted, or numbers read off the fit, is drawn as the fit: the readings along one line of steps ("0, 40, 80"), a reading for each group at each
 * step, or the two cut-offs of a filter. Four in five of its numbers have to be the readings themselves, or an average of those at one step; or all of them the fit's own.
 */
export function copiedFit(form: Form, p: Copied, paper: Paper): Made | null {
  if (!["lines", "pairs", "sides", "dots"].includes(p.kind)) return null;
  const cells = p.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c] : [])));
  if (cells.length < 2) return null;
  for (const f of fittedIn(paper.m).slice(0, 2)) {
    // This plot runs from warm to cool, so a title about a rise with warmth keeps the line it was given.
    if (f.fam === "arr" && !/\benerg(?:y|ies)\b|\bE\s?a\b/.test(p.title)) continue;
    const own = f.told.filter((q) => !["r", "r2", "se"].includes(q.key)),
      read =
        cells.length <= 4 &&
        cells.every((c) => own.some((q) => Math.abs((q.w.bare ?? q.w.v) - c.v) < 1e-9)) &&
        new Set(cells.map((c) => c.v)).size > 1,
      live = f.dots,
      at = new Map<string, number[]>();
    for (const d of live) (at.get(`${d.g}|${d.x}`) ?? at.set(`${d.g}|${d.x}`, []).get(`${d.g}|${d.x}`)!).push(d.y);
    const V = [...live.map((d) => d.y), ...[...at.values()].map((v) => v.reduce((a, b) => a + b, 0) / v.length)],
      hit = cells.filter((c) => V.some((v) => Math.abs(v - c.v) <= 0.5 * 10 ** -c.dp + 1e-6)).length;
    if (!read && !(cells.length >= 4 && hit >= cells.length * 0.8)) continue;
    const o = fitted.offers(f.t, paper.m).find((q) => q.set?.fam === f.fam && q.set?.yard === f.y.name);
    if (!o) continue;
    const q = fitted.made(
      form,
      o,
      { title: p.title, strong: p.strong, ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) },
      paper.m,
    );
    if ("g" in q) return q;
  }
  return null;
}
/** Said among the misses, never on the page: the write-up fits a curve, and these readings don't give its numbers back, so none is drawn. */
export function unfitted(m: Material): string | null {
  const f = spokenOf(m.wrote ?? m.text).filter((q) => q !== "log");
  return f.length && !fittedIn(m).length
    ? `fit: the write-up speaks of a fit (${f.join(", ")}), and none worked out from its tables gives its numbers back, so no curve is drawn`
    : null;
}
export const fitted: Kind = {
  offers(t, m) {
    return fittedIn(m)
      .filter(
        (f, k, all) =>
          f.t === t &&
          (k === 0 ||
            !all
              .slice(0, k)
              .some(
                (q) =>
                  q.y.name === f.y.name ||
                  (q.fam === f.fam && (q.t !== f.t || q.told.map((w) => w.w.text).join() === f.told.map((w) => w.w.text).join())),
              )),
      )
      .slice(0, 2)
      .map(
        (f): Offer => ({
          form: "curve",
          table: t.id,
          parts: { x: f.x.name, y: f.y.of[0]!.name, ...(f.byCol ? { by: f.byCol } : {}) },
          set: { kind: "fitted", fam: f.fam, yard: f.y.name, how: f.how },
          says: saysOffer(f, m),
        }),
      );
  },
  made(form, o, words, m) {
    const f = fittedIn(m).find(
      (q) => q.t.id === o.table && q.fam === o.set?.fam && q.y.name === o.set?.yard && q.x.name === o.parts.x && q.byCol === o.parts.by,
    );
    if (!f) return { miss: "the fit can't be worked out again" };
    const t = f.t,
      live = f.dots.filter((d) => !d.out),
      top = Math.max(...live.map((d) => d.x)),
      foot = Math.min(...live.map((d) => d.x)),
      ys = live.map((d) => d.y),
      hi = Math.max(...ys),
      lo = Math.min(...ys),
      far = f.dots.filter(
        (d) =>
          d.out && (d.x > top + (top - foot) * 0.3 || d.x < foot - (top - foot) * 0.3 || d.y > hi + (hi - lo) * 0.5 || d.y < lo - (hi - lo) * 0.5),
      ),
      D = f.dots.filter((d) => !far.includes(d)),
      notes: string[] = [];
    if (D.length > rowsMost || !D.length) return { miss: "too many readings to fit in view" };
    const [row, rows] = dotNames(t, m, live.length),
      gone = f.dots.filter((d) => d.out),
      hx = heading(f.x, m),
      labels = t.cols.find((c) => c.type === "label" && !c.made && new Set(c.raw).size > t.n * 0.8),
      two = f.y.of.length === 2 && f.y.how ? f.y.of : [],
      unit = hx.unit && hx.unit.length < 14 ? hx.unit : undefined;
    if (gone.length === 1) notes.push(`The fit doesn\u2019t count one ${row} the write-up set aside`);
    if (gone.length > 1)
      notes.push(`${gone.length === 1 ? `One ${row} is` : `${gone.length} ${rows} are`} left out of the fit, as the write-up says`);
    if (f.y.note) notes.push(f.y.note);
    const S: NonNullable<Offer["set"]> = {
      ...o.set,
      keys: f.told.map((q) => `${q.key}:${q.g}`),
      dps: f.told.map((q) =>
        Math.min(
          6,
          q.dp +
            (q.key === "per" &&
            q.dp === 0 &&
            Math.abs(q.w.v) < 10 &&
            /\b(?:nearly|almost|about|around|roughly|just (?:over|under))\s$/i.test(q.w.s.slice(0, q.w.at))
              ? 1
              : 0),
        ),
      ),
    };
    if (far.length) S.far = far.length;
    if (f.kelvins) S.kelvins = true;
    if (f.f0) S.f0 = f.f0;
    if (f.q) S.q = f.q;
    if (f.high) S.high = true;
    if (f.flat !== undefined) S.flat = f.flat;
    if (f.y.ends) S.ends = f.y.ends;
    const per = f.told.find((q) => q.key === "per"),
      econ = f.told.find((q) => q.key === "econ");
    if (per) {
      S.per = per.n!;
      if (per.word) S.perWord = per.word;
    }
    if (econ) {
      S.econ = f.econ!;
      const w = [/\b(?:economic|best|most profitable)\s\w+/i, /\boptimum(?:\s(?:rate|dose|level))?/i, /\bbreak-?even\b/i]
        .map((re) => re.exec(econ.w.s)?.[0])
        .find(Boolean);
      if (w) S.econWord = low(w);
    }
    const data: PlotData = {
      rows: D.length,
      cols: [
        column(
          "x",
          D.map((d) => d.x),
          f.x.dp,
          unit,
        ),
        column(
          "y",
          D.map((d) => d.y),
          f.y.dp,
          f.y.unit,
        ),
        ...(f.names.length
          ? [
              groups(
                "by",
                D.map((d) => f.names[d.g]!),
                f.names,
              ),
            ]
          : []),
        ...(D.some((d) => d.out)
          ? [
              column(
                "out",
                D.map((d) => (d.out ? 1 : 0)),
              ),
            ]
          : []),
        ...(labels
          ? [
              groups(
                "name",
                D.map((d) => labels.raw[d.row] || null),
              ),
            ]
          : []),
        ...two.map((c, k) =>
          column(
            k ? "of" : "part",
            D.map((d) => c.num![d.row]!),
            c.dp,
            c.unit,
          ),
        ),
      ],
    };
    const names: Record<string, string> = {
      x: hx.name,
      y: f.y.name,
      row,
      rows,
      ...(f.byCol ? { by: cap(plainName(f.byCol)) } : f.names.length ? { by: "Group" } : {}),
      ...(two[0] ? { part: heading(two[0], m).name, of: heading(two[1]!, m).name } : {}),
    };
    // The student fitted the numbers before the table rounded them: what is printed is theirs, and an edit moves it as far as it moves the fit.
    const bareG = bare(S, data),
      L = lotsOf(bareG),
      offs = f.told.map((q) => {
        const v = L[q.g] ? valueOf(bareG, L[q.g]!, q.key) : null,
          w = Math.abs(q.w.bare ?? q.w.v);
        return v === null || Math.abs(Math.abs(v) - w) <= 0.5 * 10 ** -q.w.dp + 1e-9 || q.key === "r2"
          ? 0
          : Math.round((Math.sign(v) * w - v) * 1e6) / 1e6;
      });
    if (offs.some((v) => v !== 0)) S.offs = offs;
    return finish(form, { t, data, names, set: S, notes, y: ["y"], ...(f.names.length ? { by: "by" } : {}) }, words, wordsBy(m));
  },
  facts(g) {
    const L = lotsOf(g),
      out: Vouched[] = [],
      fam = famOf(g),
      many = L.length > 1,
      x = xWord(g),
      y = yWord(g),
      u = ux(g),
      put = (key: string, value: number | null | undefined, dp: number, says: string, unit?: string) => {
        if (value !== null && value !== undefined && Number.isFinite(value)) out.push({ key, value, dp, says, ...(unit ? { unit } : {}) });
      },
      H = hot(g),
      order = [...L].sort((a, b) => (H.includes(b.k) ? 1 : 0) - (H.includes(a.k) ? 1 : 0));
    const WORDS: Record<string, [string, string | undefined]> = {
      half: [`${x} that halves it half every each halved doubles`, u],
      k: ["constant coefficient rate", undefined],
      tau: ["time constant", u],
      at: [`${x} at the peak best highest`, u],
      top: [`top most highest maximum ${y} plateau`, uy(g)],
      econ: [`${x} ${set(g, "econWord", "best value")} above best worth`, u],
      ea: ["activation energy", "kJ/mol"],
      km: [`${x} for half the top ${y} Km half speed`, u],
      mid: [`${x} half-way midpoint`, u],
      n: ["exponent power", undefined],
      r: ["correlation r", undefined],
      r2: ["R squared", undefined],
      cut: ["measured cut-off built", u],
      design: ["calculated designed cut-off", u],
      hill: ["Hill slope", undefined],
      rate: ["growth rate", undefined],
      from: [`${y} at the start`, uy(g)],
      each: ["percent for each", "%"],
    };
    for (const l of order) {
      if (!l.c) continue;
      const at = many ? ` ${l.name}` : "",
        keys = new Set([
          ...set<string[]>(g, "keys", [])
            .filter((k) => k.endsWith(`:${l.k}`))
            .map((k) => k.split(":")[0]!),
          ...(fam === "filt"
            ? ["cut", "design"]
            : readsOf(fam, l.c)
                .map((r) => r.key)
                .filter((k) => k !== "se" && k !== "cross")),
        ]);
      for (const key of keys) {
        const v = valueOf(g, l, key);
        if (v === null) continue;
        if (key === "per") {
          const p = set(g, "per", 1);
          put(
            `per:${l.k}`,
            v,
            dpOf(g, l, key, v),
            `${y} ${v < 0 ? "lower less" : "higher more"} for every ${number(p, 0)} more ${x}${at}`,
            uy(g) === "%" ? undefined : uy(g),
          );
          put(`perunit:${l.k}`, v, dpOf(g, l, key, v), `points ${y} for every ${number(p, 0)} ${x}${at}`, "%");
          continue;
        }
        const w = WORDS[key];
        if (!w) continue;
        put(`${key}:${l.k}`, v, Math.max(dpOf(g, l, key, v), 1), `${w[0]}${at}`, w[1]);
        // "136 kg of nitrogen" is a title's way of saying 136 kg/ha.
        const part = /^([^\s/]+)(?:\/| per )/.exec(w[1] ?? "")?.[1];
        if (part) put(`${key}part:${l.k}`, v, Math.max(dpOf(g, l, key, v), 1), `${w[0]}${at}`, part);
      }
    }
    const spot = SPOT[fam];
    if (many && spot && order.length === 2) {
      const [a, b] = order.map((l) => valueOf(g, l, spot));
      if (a && b) {
        const hi = Math.max(a, b),
          lo = Math.min(a, b);
        put("times", hi / lo, 2, "times as much more", "x");
        put("times2", hi / lo, 2, "times as much more");
        put("gap", hi - lo, 2, "more difference", u);
      }
    }
    if (fam === "filt" && L[0]) {
      const a = valueOf(g, L[0], "cut"),
        b = valueOf(g, L[0], "design");
      if (a && b) {
        put("off", (100 * Math.abs(a - b)) / b, 1, "below above within calculated designed", "%");
        put("offhz", Math.abs(a - b), 0, "below above difference", u);
      }
    }
    if (fam === "arr" && L[0]) put("ten", tenMore(g, L[0]), 1, "times faster for each 10 degrees", undefined);
    if (fam === "rise") put("part63", 63, 0, "part of the way full charged", "%");
    if (fam === "power" && L[0]?.c) put("twice", 2 ** L[0].c.par.n!, 1, "times as much when it doubles");
    for (const l of order) {
      if (!l.on.length) continue;
      const s = [...l.on].sort((a, b) => a.x - b.x),
        a = s[0]!,
        b = s.at(-1)!,
        at = many ? ` ${l.name}` : "";
      put(`first:${l.k}`, a.y, g.col("y")?.dp ?? 1, `${y} at the start${at}`, uy(g));
      put(`last:${l.k}`, b.y, g.col("y")?.dp ?? 1, `${y} at the end${at}`, uy(g));
      if (a.y && b.y) {
        put(`ratio:${l.k}`, Math.max(a.y / b.y, b.y / a.y), 1, `times faster higher more from first to last${at}`);
        put(`ratiox:${l.k}`, Math.max(a.y / b.y, b.y / a.y), 1, `times faster higher more${at}`, "x");
      }
      put(`fromx:${l.k}`, a.x, g.col("x")?.dp ?? 0, `${x} from first`, u);
      put(`tox:${l.k}`, b.x, g.col("x")?.dp ?? 0, `${x} to last`, u);
    }
    put(
      "n",
      L.reduce((n, l) => n + l.on.length, 0),
      0,
      `${g.name("rows")} in all`,
    );
    return out;
  },
  draw(f, s, g) {
    const L = lotsOf(g).filter((l) => l.c),
      fam = famOf(g),
      H = hot(g),
      z = s.tag,
      ts = tickSize(s),
      many = L.length > 1;
    if (!L.length) return;
    const all = L.flatMap((l) => l.on),
      shown = L.flatMap((l) => [...l.on, ...l.off]),
      X = shown.map((d) => d.x),
      xlo = Math.min(...X),
      xhi = Math.max(...X),
      curveAt = (l: Lot): [number, number] => {
        const a = l.on.map((d) => d.x);
        return [
          ["exp", "sat", "rise"].includes(fam) && Math.min(...a) > 0 && Math.min(...a) < (Math.max(...a) - Math.min(...a)) * 0.12
            ? fam === "exp"
              ? Math.min(...a)
              : 0
            : Math.min(...a),
          Math.max(...a),
        ];
      };
    const strip = many && !!SPOT[fam] ? L.map((l) => ({ l, p: spotOf(g, l) })).filter((q): q is { l: Lot; p: P } => !!q.p) : [],
      tops = fam === "sat" && L.every((l) => valueOf(g, l, "top") !== null) ? L.map((l) => valueOf(g, l, "top")!) : [],
      stair = fam === "exp" && !many ? valueOf(g, L[0]!, "half") : null,
      V = [
        ...shown.map((d) => d.y),
        ...L.flatMap((l) => {
          const [a, b] = curveAt(l);
          return Array.from({ length: 21 }, (_, k) => l.c!.fn(a + ((b - a) * k) / 20 || 1e-9));
        }).filter(Number.isFinite),
        ...tops,
      ],
      vlo = Math.min(...V),
      vhi = Math.max(...V),
      logY = fam === "arr" || fam === "power",
      ends = set<number[]>(g, "ends", []);
    const zero = !logY && fam !== "filt" && vlo >= 0 && (vlo < vhi * 0.55 || ["exp", "sat", "rise", "sig"].includes(fam)),
      lead = loud(g, L[0]!),
      two = byEnds(g),
      /** What the fit gives: the large words of the picture, unless the title is about the readings themselves. */
      top1 = (text: string) => (two ? { text, weight: "b" as const } : { text, size: big, weight: "f" as const }),
      crowd = !many && !!lead && all.length > 60 && !["exp", "quad", "filt"].includes(fam) && !SPOT[fam],
      roof = nameRoom(s, g.title("y")) + (stair ? z * 2.1 : crowd ? (s.phone ? z * 4.4 : z * 2.2) : 0),
      H1 = s.phone ? 250 : 330,
      top = roof,
      foot = top + H1,
      right = s.w - EDGE;
    const yt = logY
        ? mild(vlo, vhi, 6)
        : fam === "filt"
          ? ticks(Math.max(vlo, -200), Math.max(0, vhi), 5)
          : ends.length === 2
            ? ticks(ends[0]!, ends[1]!, 4)
            : (() => {
                const [a, b] = nice(zero ? 0 : vlo, vhi, 5);
                return ticks(a, zero ? vhi * 1.02 : b, 5);
              })(),
      ylo = logY
        ? Math.min(vlo * 0.93, yt[0]?.v ?? vlo)
        : fam === "filt"
          ? vlo - 1.5
          : ends.length === 2
            ? ends[0]!
            : zero
              ? 0
              : Math.min(vlo, yt[0]!.v),
      yhi = logY
        ? vhi * 1.07
        : ends.length === 2
          ? ends[1]!
          : fam === "filt"
            ? Math.max(vhi, 0) + 1.5
            : Math.max(vhi * (zero ? 1.03 : 1), yt.at(-1)!.v),
      y = scale(ylo, yhi, foot, top + 8, logY),
      left = leftRoom(s, yt),
      pad = 8;
    // An Arrhenius plot keeps the student's own spacing, one over the temperature, with the temperatures themselves printed along it.
    const kel = set(g, "kelvins", false),
      inv = fam === "arr",
      turnedX = scale(1 / kelvin(xhi, kel), 1 / kelvin(xlo, kel), left + pad + 6, right - 10),
      logX = fam === "filt" || fam === "power" || (fam === "sig" && xlo > 0 && xhi / xlo > 50) || (fam === "log" && xhi / xlo > 50),
      fromNought = !logX && !inv && xlo >= 0 && xlo < (xhi - xlo) * 0.25,
      [nx0, nx1] = logX || inv ? [xlo, xhi] : fromNought ? [0, xhi] : [xlo, xhi],
      straightX = scale(
        logX ? nx0 * 0.92 : nx0,
        logX ? nx1 * 1.08 : nx1 + (nx1 - nx0) * 0.015,
        left + (fromNought && !logX ? 0 : pad),
        right - 4,
        logX,
      ),
      x = (
        inv ? Object.assign((v: number) => turnedX(1 / kelvin(v, kel)), { back: turnedX.back, lo: xlo, hi: xhi, log: false }) : straightX
      ) as Axis["at"];
    const xt1 = inv
      ? ticks(xlo, xhi, 5)
          .reverse()
          .map((t) => ({ v: t.v, text: t.text }))
      : logX
        ? xhi / xlo > 300
          ? decadeTicks(xlo, xhi).filter((t) => t.v >= xlo * 0.9 && t.v <= xhi * 1.1)
          : logTicks(xlo, xhi, s.phone ? 4 : 7)
        : ticks(nx0, nx1, s.phone ? 4 : 7);
    // "From 20.1 to 40.1 \u00b0C", "light went 100 to 900": where the readings begin and end, if the title says so.
    const xt = withPlaces(
      xt1,
      L.flatMap((l) => {
        const X1 = l.on.map((d) => d.x);
        return (
          [
            ["fromx", Math.min(...X1)],
            ["tox", Math.max(...X1)],
          ] as const
        ).flatMap(([key, v]) => (inTitle(g, `${key}:${l.k}`) ? [{ v, text: number(v, g.col("x")?.dp ?? 0) }] : []));
      }).filter((q, i, all) => all.findIndex((p) => p.v === q.v) === i),
    ).sort((a, b) => x(a.v) - x(b.v));
    leftAxis(s, y, yt, left, right, g.title("y"), 0, { grid: true });
    s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
    const marks: { x: number; y: number; k: number; shade: "strong" | "soft" | "quiet" }[] = [],
      big = s.phone ? 21 : 25,
      rad = all.length > 400 ? 1.6 : all.length > 60 ? 2.4 : 3.4,
      box = { x: left + 6, y: top, w: right - left - 6, h: H1 - 6 };
    if (!logY && !zero && ylo > 0 && ends.length !== 2) {
      const t = startsAt(ylo, yt, (v) => (uy(g) === "%" ? `${v}%` : v));
      s.said.push(`${t}.`);
      s.keep.push(`${t}.`);
    }
    const paths = L.map((l) => {
      const [a, b] = curveAt(l),
        n = 96,
        pts = Array.from({ length: n + 1 }, (_, k): P => {
          const v = logX ? Math.max(a, 1e-9) * (b / Math.max(a, 1e-9)) ** (k / n) : a + ((b - a) * k) / n;
          return [x(v), y(Math.max(l.c!.fn(v), logY ? ylo : -Infinity))];
        }).filter((p) => Number.isFinite(p[1]) && p[1] <= foot + 0.5 && p[1] >= top - 2);
      return { l, pts };
    });
    for (const l of L) {
      const on = H.includes(l.k),
        shade = many ? (on ? ("strong" as const) : ("soft" as const)) : ("strong" as const),
        P1 = l.on.map((d): P => [x(d.x), y(d.y)]);
      if (P1.length > 60) specks(s, "marks", shade, P1, rad);
      else {
        s.marks("marks", shade, P1, rad, { halo: true });
        P1.forEach(([a, b]) => s.room.dot(a, b));
      }
      l.on.forEach((d, k) => marks.push({ x: P1[k]![0], y: P1[k]![1], k: d.i, shade }));
      if (l.off.length)
        rings(
          s,
          "marks",
          "quiet",
          l.off.map((d): P => [x(d.x), y(d.y)]),
          3.8,
          true,
        );
      l.off.forEach((d) => marks.push({ x: x(d.x), y: y(d.y), k: d.i, shade: "quiet" }));
    }
    for (const { l, pts } of paths) {
      const on = H.includes(l.k);
      if (many) s.line("groups>groups", joined(pts), `gx-run gx-s-${on ? "strong" : "soft"}`);
      else fine(s, "groups", "ink", joined(pts), 1.5);
      pts.forEach((p, k) => {
        if (k % 4 === 0 && k) s.room.line(pts[k - 4]!, p, 1);
      });
    }
    const words = (
      text: string,
      at: { x: number; y: number },
      o: { big?: string; prefer?: [number, number]; far?: number; bold?: boolean } = {},
    ): void => {
      const lines = { ...o, max: s.phone ? 130 : 190, far: o.far ?? 200 };
      if (!near(s, "finding", text, { ...at, r: 6 }, box, lines) && !near(s, "finding", text, { ...at, r: 6 }, box, { ...lines, max: 110, far: 400 }))
        under(s, `${o.big ? `${o.big} ` : ""}${text}.`);
    };
    const only = L[0]!,
      off = L.flatMap((l) => l.off);
    if (strip.length > 1) {
      const order = [...strip].sort((a, b) => a.p[0] - b.p[0]),
        rowH = s.phone ? 30 : 34,
        y0 = foot + 26 + ts * LEAD,
        end = y0 + (order.length - 1) * rowH + 24,
        inside = (q: { p: P }) => q.p[0] <= xhi,
        wide = Math.max(left - 8, ...order.filter(inside).map((q) => x(q.p[0]))) + 14;
      if (tops.length) {
        const hi = Math.min(...tops.map((v) => y(v))),
          txt = `Top ${yWord(g)}, ${[...new Set(L.map((l) => print(g, l, "top")))].join(" and ")}`;
        for (const v of tops) s.line("guides", `M${r1(left)} ${r1(y(v))}H${r1(right)}`, "gx-guide");
        const at = L.map((l) => ({ v: y(valueOf(g, l, "top")!), t: print(g, l, "top") })).sort((a, b) => a.v - b.v);
        if (at.length === 2 && at[1]!.v - at[0]!.v > z * 2.4)
          at.forEach((q, k) =>
            s.write("guides", [{ text: k ? `Top, ${q.t}` : `Top ${yWord(g)}, ${q.t}` }], right, q.v - z * LEAD - 4, "end", { halo: true }),
          );
        else s.write("guides", [{ text: txt }], right, hi - z * LEAD - 4, "end", { halo: true });
      }
      for (const { l, p } of order) {
        const on = H.includes(l.k),
          shade = on ? ("strong" as const) : ("soft" as const),
          px = x(p[0]),
          py = y(p[1]),
          k = order.findIndex((q) => q.l === l),
          Y = y0 + k * rowH;
        if (inside({ p })) {
          s.line("guides>finding", `M${r1(left)} ${r1(py)}H${r1(px)}V${r1(Y - 6)}`, on ? "gx-guide" : "gx-grid");
          pin(s, "finding", px, py);
          s.marks("finding", shade, [[px, Y]], on ? 5.4 : 4.4, { halo: true, sole: true });
          marks.push({ x: px, y: Y, k: l.on[0]!.i, shade });
        }
        const v = print(g, l, SPOT[fam]!, ux(g)),
          lines = on ? { text: v, size: big, weight: "f" as const, row: true } : { text: v, weight: "b" as const, row: true },
          b = s.write("finding>finding", [lines], wide, Y - ((on ? big : z) * LEAD) / 2, "start", { halo: true });
        const room1 = s.w - b.x - b.w - 14,
          late = `${low1(l.name)}, past the last reading`,
          long = !inside({ p }) && s.size([{ text: late, weight: "b" }]).w <= room1;
        if (!inside({ p }) && !long) under(s, `${v} is past the last reading.`);
        s.write(
          "groups>finding",
          [{ text: fitRows(s, long ? late : low1(l.name), room1, on ? "b" : "r", 1)[0]!, weight: on ? ("b" as const) : ("r" as const), row: true }],
          b.x + b.w + 9,
          Y - (z * LEAD) / 2,
          "start",
          { halo: true },
        );
      }
      s.write(
        "groups>finding",
        [
          {
            text: SPOT[fam] === "half" ? "To halve it" : fam === "rise" ? "To get 63% of the way" : `For half the top ${yWord(g)}`,
            size: ts,
            tone: "muted",
          },
        ],
        wide,
        foot + 8,
        "start",
        { halo: true },
      );
      if (off.length === 1) near(s, "groups>marks", "left out", { x: x(off[0]!.x), y: y(off[0]!.y), r: 5 }, box, { far: 60 });
      s.h = footAxis(s, x, xt, end, left, right, g.title("x"));
      answers(
        s,
        f,
        g,
        marks,
        L.filter((l) => H.includes(l.k)).map((l) => l.on[0]!.i),
      );
      return;
    }
    s.h = footAxis(s, x, xt, foot, left, right, inv ? `${g.title("x")}, cooler to the right` : g.title("x"));
    if (stair && lead && only.c) {
      // Down the curve a half at a time, each tread as long as the last.
      const x0 = curveAt(only)[0],
        fn = only.c.fn,
        up = only.c.par.k! < 0,
        n = Math.min(6, Math.floor((xhi - x0) / stair + 0.02)),
        corner = Array.from({ length: n + 1 }, (_, k): P => [x(x0 + k * stair), y(fn(x0 + k * stair))]);
      if (n) {
        s.line(
          "guides",
          corner
            .slice(1)
            .map((p, k) =>
              up
                ? `M${r1(corner[k]![0])} ${r1(corner[k]![1])}H${r1(p[0])}V${r1(p[1])}`
                : `M${r1(corner[k]![0])} ${r1(corner[k]![1])}H${r1(p[0])}V${r1(p[1])}`,
            )
            .join(""),
          "gx-lead",
        );
        corner.forEach((p, k) => {
          if (k > 0 && k < 4 && p[0] < x(xhi) - 6) pin(s, "finding", p[0], p[1], 3.6);
        });
      }
      const STEP = up ? ["", "twice", "4 times", "8 times"] : ["", "half left", "a quarter", "an eighth"];
      if (!s.phone || !up)
        corner.forEach((p, k) => {
          const t = STEP[k];
          if (k && t && p[1] < foot - 24 && (up || p[0] + 10 + s.size([{ text: t }]).w < s.w - EDGE))
            s.write("finding", [{ text: t }], p[0] + (up ? -8 : 8), p[1] - z * LEAD - 4, up ? "end" : "start", { halo: true });
        });
      if (up)
        words(
          two ? `${lead.big} ${lead.words}` : lead.words,
          { x: corner[Math.max(1, n)]?.[0] ?? left, y: corner[Math.max(1, n)]?.[1] ?? top },
          { ...(two ? {} : { big: lead.big }), prefer: [-1, -0.4] },
        );
      else {
        const b = s.write("finding", [top1(lead.big)], corner[0]![0] + 6, corner[0]![1] - (two ? z * LEAD + 9 : big * LEAD + 6), "start", {
          halo: true,
        });
        s.write("finding", [{ text: lead.words, weight: "b" }], b.x + b.w + 8, corner[0]![1] - z * LEAD - 9, "start", { halo: true });
      }
    } else if (fam === "quad" && lead && only.c) {
      const keys = heardAt(g, "econ") ? ["econ", "at"] : ["at"];
      keys.forEach((key, n) => {
        const v = valueOf(g, only, key);
        if (v === null || v < xlo || v > xhi) return;
        const px = x(v),
          py = y(only.c!.fn(v));
        s.line("guides>finding", `M${r1(px)} ${r1(py)}V${r1(foot)}`, n ? "gx-grid" : "gx-guide");
        pin(s, "finding", px, py);
        s.room.line([px, py], [px, foot], 1);
      });
      const v0 = valueOf(g, only, keys[0]!);
      if (v0 !== null && v0 >= xlo && v0 <= xhi) {
        const px = x(v0),
          text = s.phone ? fitRows(s, lead.words, 130, "b", 2) : [lead.words],
          lines = [
            top1(lead.big),
            ...text.map((q) => ({ text: q, weight: "b" as const })),
            ...(keys[1] && valueOf(g, only, "at") !== null ? [{ text: `peak at ${print(g, only, "at")}`, tone: "muted" as const }] : []),
          ],
          h = s.size(lines).h;
        const tight = foot - y(only.c.fn(v0)) < h + 40,
          y0 = tight ? top + 4 : foot - h - 14;
        if (tight) {
          s.line("guides>finding", `M${r1(px)} ${r1(y0 + h + 4)}V${r1(y(only.c.fn(v0)) - 8)}`, "gx-guide");
          s.write("finding", lines, px, y0, "middle", { halo: true });
        } else s.write("finding", lines, px - 10, y0, "end", { halo: true });
      }
    } else if (fam === "filt" && lead && only.c) {
      const cut = valueOf(g, only, "cut"),
        des = valueOf(g, only, "design"),
        flat = set(g, "flat", 0) - 3;
      const hi = set(g, "high", false),
        px = cut === null ? right : x(cut);
      s.line("guides>finding", `M${r1(hi ? right : left)} ${r1(y(flat))}H${r1(px)}V${r1(foot)}`, "gx-guide");
      s.room.line([hi ? right : left, y(flat)], [px, y(flat)], 1);
      s.room.line([px, y(flat)], [px, foot], 1);
      if (cut !== null) {
        pin(s, "finding", px, y(flat));
        const side = hi ? right - px - 12 : px - 12 - left,
          wrap = (t: string, weight: "r" | "b") => fitRows(s, t, side, weight, 2),
          cal = des === null ? "" : `${print(g, only, "design")} calculated`;
        if (s.size([{ text: lead.big, size: big, weight: "f" }]).w > side) under(s, `${lead.big} measured, against ${cal}.`);
        else
          s.write(
            "finding",
            [
              top1(lead.big),
              { text: "measured", weight: "b" },
              ...(cal ? wrap(cal, "r").map((text) => ({ text })) : []),
              ...wrap(s.phone ? "3 dB down" : "at 3 dB down, half the power", "r").map((text) => ({ text, tone: "muted" as const })),
            ],
            px + (hi ? 12 : -12),
            y(flat) + 8,
            hi ? "start" : "end",
            { halo: true },
          );
      }
    } else if (SPOT[fam] && lead && !many) {
      const p = spotOf(g, only);
      if (tops.length) {
        s.line("guides", `M${r1(left)} ${r1(y(tops[0]!))}H${r1(right)}`, "gx-guide");
        s.write("guides", [{ text: `Top ${yWord(g)}, ${print(g, only, "top", uy(g))}` }], right, y(tops[0]!) - z * LEAD - 4, "end", { halo: true });
      }
      if (p && p[0] <= xhi) {
        s.line("guides>finding", `M${r1(left)} ${r1(y(p[1]))}H${r1(x(p[0]))}V${r1(foot)}`, "gx-guide");
        s.room.line([x(p[0]), y(p[1])], [x(p[0]), foot], 1);
        pin(s, "finding", x(p[0]), y(p[1]));
        words(lead.words, { x: x(p[0]), y: y(p[1]) }, { big: lead.big, bold: true, prefer: [1, 0.6], ...(two ? { big: "" } : {}) });
      }
    } else if (crowd && lead) {
      const b = s.write("finding", [top1(lead.big)], left + 6, top - (s.phone ? z * 4 : big * LEAD + 6), "start"),
        text = [lead.words, lead.more].filter(Boolean).join(fam === "power" ? ", " : ". ");
      s.write(
        "finding",
        (s.phone ? fitRows(s, text, right - left - 6, "b", 2) : [text]).map((q) => ({ text: q, weight: "b" as const })),
        s.phone ? left + 6 : b.x + b.w + 9,
        s.phone ? b.y + b.h : b.y + (big - z) * LEAD * 0.75,
      );
    } else if (lead && !many) {
      const q = paths[0]!.pts,
        at = q[Math.round(q.length * (fam === "arr" ? 0.45 : falls(only) ? 0.62 : 0.4))] ?? [left, top];
      const say1 = [s.phone && ux(g) === "%" ? lead.words.replace(/ more .*$/, " more") : lead.words, lead.more]
          .filter(Boolean)
          .join(fam === "power" ? ", " : ". "),
        prefer: [number, number] = falls(only) !== inv ? [0.8, -1] : [-0.8, -1];
      if (two?.times) {
        const e = [...only.on].sort((a, b) => a.x - b.x),
          n = Math.max(e.at(-1)!.y / e[0]!.y, e[0]!.y / e.at(-1)!.y);
        words(
          `from ${short(e[0]!.x)} to ${say(e.at(-1)!.x, g.col("x")?.dp ?? 0, ux(g))}`,
          { x: at[0], y: at[1] },
          { big: `${number(n, 1)}\u00d7`, bold: true, prefer },
        );
        // What the slope gives, on the other side of the line.
        near(s, "finding", `${lead.big} ${say1}`, { x: at[0], y: at[1], r: 6 }, box, { far: 160, prefer: [-prefer[0], -prefer[1]] });
      } else words(two ? `${lead.big} ${say1}` : say1, { x: at[0], y: at[1] }, { ...(two ? {} : { big: lead.big }), prefer });
    } else if (many) {
      const e = paths.map((p) => p.pts.at(-1)!);
      L.forEach((l, k) =>
        words(
          `${l.name}${heardAt(g, "per") ? `, ${print(g, l, "per")}` : ""}`,
          { x: e[k]![0], y: e[k]![1] },
          { bold: H.includes(l.k), prefer: [-0.6, k ? 1 : -1] },
        ),
      );
    }
    if (two && (two.first || two.last)) {
      const e = [...only.on].sort((a, b) => a.x - b.x),
        dp = g.col("y")?.dp ?? 1;
      // "Rose 13 to 112 mA": what it came to is the large one, and where it began the bold one.
      for (const [d, on] of [
        [e.at(-1)!, two.last],
        [e[0]!, two.first],
      ] as const)
        if (on) {
          const t = say(d.y, dp, uy(g)),
            big1 = d === e.at(-1) || !two.last;
          if (
            !near(
              s,
              "finding",
              big1 ? "" : t,
              { x: x(d.x), y: y(d.y), r: 5 },
              { x: left, y: 0, w: s.w - left, h: foot },
              { ...(big1 ? { big: t } : { bold: true }), far: 60, prefer: [d === e[0] ? 0.4 : -0.6, -1] },
            )
          )
            under(s, `${cap(yWord(g))} at ${say(d.x, g.col("x")?.dp ?? 0, ux(g))}: ${t}`);
        }
    } else if (inv && only.on.length <= 12) {
      const e = [...only.on].sort((a, b) => a.x - b.x);
      for (const d of [e[0]!, e.at(-1)!])
        near(s, "groups", short(d.y), { x: x(d.x), y: y(d.y), r: 5 }, { x: left, y: top, w: s.w - left, h: H1 }, { far: 40 });
    }
    if (off.length === 1) near(s, "groups>marks", "left out", { x: x(off[0]!.x), y: y(off[0]!.y), r: 5 }, box, { far: 60 });
    answers(s, f, g, marks, []);
  },
  tile(f, s, g) {
    const L = lotsOf(g).filter((l) => l.c);
    if (!L.length) return;
    const H = s.tall ?? s.w * 0.75,
      fam = famOf(g),
      hotOnes = hot(g),
      D = L.flatMap((l) => l.on),
      X = D.map((d) => d.x),
      Y = D.map((d) => d.y),
      logX = fam === "filt" || fam === "power",
      logY = fam === "power" || fam === "arr",
      x0 = Math.min(...X),
      x1 = Math.max(...X),
      y0 = Math.min(...Y),
      y1 = Math.max(...Y),
      kel = set(g, "kelvins", false),
      t = (v: number) => (fam === "arr" ? 1 / kelvin(v, kel) : v),
      x = scale(...((fam === "arr" ? [t(x1), t(x0)] : [x0, x1]) as [number, number]), 12, s.w - 12, logX),
      y = scale(fam === "exp" ? Math.min(0, y0) : y0, y1, H - 12, 14, logY),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
    s.h = H;
    for (const l of L) {
      const on = hotOnes.includes(l.k),
        shade = on ? ("strong" as const) : ("soft" as const),
        a = Math.min(...l.on.map((d) => d.x)),
        b = Math.max(...l.on.map((d) => d.x)),
        pts = Array.from({ length: 25 }, (_, k): P => {
          const v = logX ? a * (b / a) ** (k / 24) : a + ((b - a) * k) / 24;
          return [x(t(v)), y(Math.max(l.c!.fn(v), logY ? y0 * 0.8 : -1e12))];
        }).filter((p) => p[1] >= 3 && p[1] <= H - 3);
      s.line("groups>groups", joined(pts), `gx-run gx-s-${shade}`);
      const every = Math.max(1, Math.ceil(l.on.length / 45)),
        few = l.on.filter((_, k) => k % every === 0);
      s.marks(
        "marks",
        shade,
        few.map((d): P => [x(t(d.x)), y(d.y)]),
        few.length > 30 ? 1.8 : 2.6,
      );
      few.forEach((d) => marks.push({ x: x(t(d.x)), y: y(d.y), k: d.i, shade }));
    }
    const best = fam === "quad" ? valueOf(g, L[0]!, heardAt(g, "econ") ? "econ" : "at") : null,
      spots = best !== null ? [[best, L[0]!.c!.fn(best)] as P] : L.length < 4 ? L.map((l) => spotOf(g, l)) : [];
    for (const p of spots) if (p && p[0] > x0 && p[0] < x1) pin(s, "finding", x(p[0]), y(p[1]), 4.4);
    answers(s, f, g, marks, []);
  },
  count(g, brief) {
    const L = lotsOf(g),
      n = L.reduce((k, l) => k + l.on.length, 0),
      rows = g.name("rows"),
      fam = famOf(g),
      many = several(g),
      far = set(g, "far", 0),
      // One the fit leaves out is still there to see, as an open dot.
      open = L.reduce((k, l) => k + l.off.length, 0),
      head = `${number(far ? n : n + open, 0)}${far ? ` of ${number(n + far + open, 0)}` : ""} ${low(rows)}, one dot each`;
    if (fam === "filt") return brief ? "Dots are measured, the line is calculated." : `${head}. The line is what the design should do.`;
    if (fam === "arr" && brief && L[0]) {
      const v = tenMore(g, L[0]);
      if (v)
        return `The fit gives ${number(v, 1)} times the ${
          yWord(g)
            .split(" ")
            .slice(0, 3)
            .filter((q) => /^\p{L}{3}/u.test(q))
            .join(" ") || "amount"
        } for every 10 \u00b0C.`;
    }
    // The line is worked out here, from these very dots, so that is all that is said of it.
    const all = `${far ? head.replace(/, one dot each$/, "") : head}${far ? " and" : ", and"} ${many ? "fitted lines" : "a fitted line"}.`;
    const ten = !brief && fam === "arr" && L[0] ? tenMore(g, L[0]) : null;
    if (ten)
      return `${all} Each 10 \u00b0C warmer gives ${number(ten, 1)} times the ${
        yWord(g)
          .split(" ")
          .slice(0, 3)
          .filter((q) => /^\p{L}{3}/u.test(q))
          .join(" ") || "amount"
      }.`;
    return all;
  },
  speak(g) {
    const L = lotsOf(g).filter((l) => l.c);
    return `${cap(g.name("y"))} along ${low(g.name("x"))}, ${number(
      L.reduce((n, l) => n + l.on.length, 0),
      0,
    )} ${low(g.name("rows"))}${famOf(g) === "filt" ? " beside the calculated curve" : " with a fitted curve"}. ${L.map((l) => {
      const q = loud(g, l);
      return q
        ? `${several(g) ? `${l.name}: ` : ""}${q.big} ${q.words}${q.more ? `, ${q.more}` : ""}${valueOf(g, l, "top") !== null && famOf(g) === "sat" ? `, top ${yWord(g)} ${print(g, l, "top", uy(g))}` : ""}.`
        : "";
    }).join(
      " ",
    )}${famOf(g) === "arr" && L[0] ? ((e) => ` It goes from ${short(e[0]!.y)} to ${short(e.at(-1)!.y)}. The temperatures are spaced as one over kelvin, so the fit is a straight line.`)([...L[0].on].sort((a, b) => a.x - b.x)) : ""}`;
  },
  table(g) {
    const L = lotsOf(g),
      many = several(g),
      fam = famOf(g),
      lab = g.col("name"),
      heads = [
        cap(g.name("row") || "Reading"),
        ...(many ? [g.name("by")] : []),
        g.title("x"),
        g.title("y"),
        fam === "filt" ? "Calculated" : "The line gives",
      ],
      dy = g.col("y")?.dp ?? 1,
      dx = g.col("x")?.dp ?? 0,
      rows: string[][] = [],
      blank = many ? [""] : [];
    const NAME: Record<string, string> = {
      half: "What halves it",
      k: "Rate constant",
      tau: "Time constant",
      at: "At the peak",
      top: `Top ${yWord(g)}`,
      econ: cap(set(g, "econWord", "best value")),
      ea: "Activation energy, kJ/mol",
      km: `Half the top ${yWord(g)}`,
      mid: "Half-way point",
      n: "Exponent",
      r: "Correlation, r",
      r2: "R squared",
      cut: "Measured cut-off",
      design: "Calculated cut-off",
      per: `Change for every ${number(set(g, "per", 1), 0)} more`,
    };
    for (const l of L) {
      if (!l.c) continue;
      const keys = new Set([
        ...set<string[]>(g, "keys", [])
          .filter((k) => k.endsWith(`:${l.k}`))
          .map((k) => k.split(":")[0]!),
        ...(SPOT[fam] ? [SPOT[fam]!] : []),
        ...(fam === "sat" ? ["top"] : []),
      ]);
      for (const key of keys) {
        const v = NAME[key] ? print(g, l, key) : "";
        if (v) {
          const across = ["half", "tau", "at", "econ", "km", "mid", "cut", "design"].includes(key);
          rows.push([NAME[key]!, ...(many ? [l.name] : []), across ? v : "", across ? "" : v, ""]);
        }
      }
      if (fam === "power" && l.c)
        rows.push(["Times as much for twice", ...blank, "", `${number(2 ** l.c.par.n!, 2 ** l.c.par.n! < 10 ? 1 : 0)}\u00d7`, ""]);
    }
    const D = L.flatMap((l) => [...l.on.map((d) => ({ l, d, out: false })), ...l.off.map((d) => ({ l, d, out: true }))]).sort(
        (a, b) => a.l.k - b.l.k || a.d.x - b.d.x,
      ),
      step = D.length > 60 ? Math.ceil(D.length / 60) : 1;
    D.filter((_, k) => k % step === 0).forEach(({ l, d, out }, k) =>
      rows.push([
        `${lab ? word(g, "name", d.i) || String(k + 1) : String(k + 1)}${out ? ", left out" : ""}`,
        ...(many ? [l.name] : []),
        number(d.x, dx),
        number(d.y, dy),
        l.c ? number(l.c.fn(d.x), dy) : "",
      ]),
    );
    return { heads, rows };
  },
  press(g, k) {
    const L = lotsOf(g),
      l = L.find((q) => [...q.on, ...q.off].some((d) => d.i === k)) ?? L[0]!,
      d = [...l.on, ...l.off].find((q) => q.i === k);
    if (!d) return { title: g.name("y"), rows: [{ text: "No reading" }] };
    const out = l.off.includes(d),
      name = word(g, "name", k),
      dy = g.col("y")?.dp ?? 1,
      a = g.col("part"),
      b = g.col("of"),
      A = g.val("part")[k],
      B = g.val("of")[k];
    return {
      title: name || `${say(d.x, g.col("x")?.dp ?? 0, ux(g))}${several(g) ? `, ${low1(l.name)}` : ""}`,
      rows: [
        {
          shade: out ? "quiet" : hot(g).includes(l.k) || !several(g) ? "strong" : "soft",
          text: `${g.name("y").replace(/,.*$/, "")} ${say(d.y, Math.min(dy, 3), uy(g))}`,
        },
        ...(name ? [{ text: `${g.name("x")} ${say(d.x, g.col("x")?.dp ?? 0, ux(g))}` }] : []),
        ...(a && b && A !== null && A !== undefined && B !== null && B !== undefined
          ? [{ text: `${number(A, a.dp ?? 0)} over ${number(B, b.dp ?? 0)}` }]
          : []),
        ...(l.c
          ? [
              {
                text: out
                  ? "Left out of the fit"
                  : `The ${famOf(g) === "filt" ? "design" : "line"} gives ${say(l.c.fn(d.x), Math.min(dy, 3), uy(g))}`,
              },
            ]
          : []),
      ],
    };
  },
  gone: (g) => !lotsOf(g).some((l) => l.c && l.on.length > 2),
  own(g) {
    const L = lotsOf(g).filter((l) => l.c),
      l = L.find((q) => hot(g).includes(q.k)) ?? L[0]!,
      other = L.find((q) => q !== l),
      fam = famOf(g),
      y = cap(yWord(g)),
      x = xWord(g),
      u = ux(g),
      key = SPOT[fam],
      short = (t: string) => t.split(/\s+/).slice(0, 12).join(" ");
    if (key && L.length > 2) {
      const V = L.map((q) => valueOf(g, q, key) ?? 0);
      return valueOf(g, l, key) === Math.max(...V)
        ? short(`${l.name} took the most ${x.split(" ").slice(0, 3).join(" ")} to get half-way`)
        : short(`${l.name} got half-way at ${print(g, l, key, u)}`);
    }
    if (key && other) {
      const a = valueOf(g, l, key)!,
        b = valueOf(g, other, key)!;
      if (a && b)
        return short(
          `${l.name} took ${number(Math.max(a, b) / Math.min(a, b), 1)} times ${a > b ? "more" : "less"} ${x.split(" ").slice(0, 3).join(" ")} to get half-way`,
        );
    }
    if (fam === "exp") return short(`${y} ${l.c!.par.k! > 0 ? "halves" : "doubles"} with every ${print(g, l, "half", u)}`);
    if (fam === "quad") {
      const at = valueOf(g, l, "at")!,
        X = l.on.map((d) => d.x);
      return at > Math.min(...X) && at < Math.max(...X)
        ? short(`${y} ${l.c!.par.c! < 0 ? "peaks" : "is lowest"} at about ${print(g, l, "at", u)}`)
        : short(`${y} ${falls(l) ? "falls" : "rises"} along a curve`);
    }
    if (fam === "arr") return short(`The activation energy came to ${print(g, l, "ea", "kJ/mol")}`);
    if (fam === "filt") {
      const a = valueOf(g, l, "cut"),
        b = valueOf(g, l, "design");
      return a && b
        ? short(`Measured cut-off came within ${number(Math.ceil((1000 * Math.abs(a - b)) / b) / 10, 1)}% of the calculated one`)
        : "Measured gain beside the calculated curve";
    }
    if (fam === "straight" || fam === "log") return short(`${y} ${falls(l) ? "falls" : "rises"} as ${x.split(" ").slice(0, 5).join(" ")} goes up`);
    if (fam === "rise") return short(`${y} got 63% of the way in ${print(g, l, "tau", u)}`);
    if (key) return short(`${y} is half-way at ${print(g, l, key, u)}`);
    return short(`${y} ${falls(l) ? "falls" : "rises"} as ${x.split(" ").slice(0, 5).join(" ")} goes up`);
  },
  means(g, a) {
    const L = lotsOf(g).filter((l) => l.c),
      t = (a.title ?? titleOf(g)).toLowerCase(),
      fam = famOf(g);
    if (!L.length) return [{ rule: "M7", what: "no curve can be fitted to these readings" }];
    const l = L[0]!;
    if (L.length === 1 && fam !== "filt") {
      const down = falls(l),
        y =
          yWord(g)
            .split(/[^\w]+/)
            .filter((q) => q.length > 3)
            .join("|") || "it",
        m = new RegExp(
          `\\b(?:${y})\\w*\\s(?:\\w+\\s)?(rose|rises|increas\\w+|climb\\w*|grew|grows|fell|falls|drop\\w*|decreas\\w+|declin\\w*)\\b(?! (?:as|when|with) (?:\\w+ )?fall)`,
        ).exec(t);
      if (fam !== "quad" && m && /^(?:fell|falls|drop|decreas|declin)/.test(m[1]!) !== down)
        return [{ rule: "M11", what: `the title says it ${m[1]}, and the fitted line ${down ? "falls" : "rises"}` }];
      if (/\bhalv\w+\b/.test(t) && fam === "exp" && !down) return [{ rule: "M11", what: "the title says it halves, and it grows" }];
      if (/\bstraight\b/.test(t) && fam !== "straight" && fam !== "arr")
        return [{ rule: "M11", what: "the title says a straight line, and the fit is a curve" }];
    }
    return [];
  },
};
const low1 = (s: string): string => low(s);
/** Ticks on a scale of ratios that spans less than ten times: whole steps a reader knows. */
function mild(lo: number, hi: number, n: number): Axis["ticks"] {
  if (hi / lo > 12) return logTicks(lo, hi, n);
  const all = [1, 1.5, 2, 3, 5, 7]
      .flatMap((k) => [0.001, 0.01, 0.1, 1, 10, 100, 1000, 1e4].map((p) => k * p))
      .filter((v) => v >= lo * 0.999 && v <= hi * 1.001)
      .sort((a, b) => a - b),
    t = all.map((v) => ({ v, text: number(v, v < 10 ? Math.max(v % 1 > 0.001 ? 1 : 0, v < 1 ? 1 - Math.floor(Math.log10(v)) : 0) : 0) }));
  return t.length >= 3 ? t.slice(-n) : ticks(lo, hi, n);
}
