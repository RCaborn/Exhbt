import { bothMove } from "../../both";
import {
  beside,
  wordsFor,
  cap,
  colOf,
  finish,
  fine,
  fitRows,
  footAxis,
  has,
  kept,
  leftAxis,
  low,
  made as column,
  number,
  r1,
  say,
  scale,
  set,
  tickSize,
  ticks,
  titleOf,
  under,
  EDGE,
  LEAD,
} from "../kit";
import { leftRoom } from "../../draw/plane";
import { plainName } from "../../num";
import {
  answers,
  agrees,
  alikeUnits,
  bare,
  clockOf,
  clockTicks,
  clockUnit,
  inWords,
  joined,
  mean,
  measures,
  NOT_X,
  outOf,
  pin,
  runs,
  saysOf,
  specks,
  spoken,
  speaksOf,
  strays,
  thinned,
  told,
  wordsBy,
  type Clock,
  type Kind,
  type P,
} from "./shared";
import { force } from "./line";
import { stretches } from "./stretch";
import { manyTurns, onTurn, turning, turnsIn } from "./turns";
import { thingsIn } from "../things";
import type { Box } from "../../draw/place";
import type { Col } from "../../table";
import type { Graph, Material, Offer, Scene, Table, Vouched } from "../types";

/**
 * Up to four measures on one clock, one over the other, or down one depth, side by side. Every reading is a mark. The stretches the write-up compares have their
 * average as a line with its number, and the highest or lowest reading it names is ringed.
 */
const PARTS = ["a", "b", "c", "d"],
  CLOCK = /\b(?:time|elapsed|seconds?|minutes?|hours?|duration|clock)\b/i,
  DOWN = /\b(?:depth|below (?:the )?surface|metres? down|cm down|bgl)\b/i,
  ALONG = /\b(?:distance|position|chainage|height|altitude|frame|angle|cycle)\b/i;

/* ---------------- asking the graph ---------------- */

type Track = { part: string; i: number[]; V: number[]; unit?: string; dp: number };
type Band = { lo: number; hi: number; rest: boolean; name: string };
const downward = (g: Graph) => set(g, "down", false),
  partsOf = (g: Graph): string[] => PARTS.filter((p) => g.col(p) && g.val(p).some((v) => v !== null));
const BANDS = new WeakMap<Graph, Track[]>();
function tracksOf(g: Graph): Track[] {
  const had = BANDS.get(g);
  if (had) return had;
  const X = g.val("x"),
    res = partsOf(g).map((part): Track => {
      const V = g.val(part),
        out = outOf(g, `out_${part}`),
        i = V.flatMap((v, k) => (v === null || X[k] === null || out.has(k) ? [] : [k])),
        c = g.col(part)!;
      return { part, i, V: i.map((k) => V[k]!), ...(c.unit ? { unit: c.unit } : {}), dp: c.dp ?? 0 };
    });
  BANDS.set(g, res);
  return res;
}
const bandsOf = (g: Graph): Band[] => {
  const v = set<number[]>(g, "bands", []),
    names = set<string[]>(g, "bandNames", []);
  return names.map((name, k) => ({ lo: v[2 * k]!, hi: v[2 * k + 1]!, rest: name === "the rest", name }));
};
/** The stretch the title is about: the one it gives the place of, or else the first the readings bear out. */
const foremost = (g: Graph): Band[] => {
  const B = bandsOf(g).filter((b) => !b.rest),
    t = titleOf(g),
    c = g.col("x")?.dp ?? 0,
    named = B.find((b) => [b.lo, b.hi].some((v) => new RegExp(`(?<![\\d.])${number(v, c)}(?!\\d|\\.\\d)`).test(t)));
  return named ? [named] : B.slice(0, 1);
};
/** The target or limit the title holds the run against, "below its target", where the write-up says what it is. */
type Line = { v: number; dp: number; word: string };
const HELD = /\b(target|limit|guideline|recommended|threshold|minimum|maximum|standard)\b/i;
const heldTo = (g: Graph): Line | null =>
  turning(g) && typeof g.r.set?.held === "number" ? { v: g.r.set.held, dp: set(g, "heldDp", 0), word: set(g, "heldWord", "limit") } : null;
function heldIn(title: string, y: Col, V: readonly (number | null)[], m: Material): Line | null {
  const word = HELD.exec(title)?.[1]?.toLowerCase();
  if (!word) return null;
  const v = V.filter((q): q is number => q !== null),
    [lo, hi] = [Math.min(...v), Math.max(...v)],
    is = saysOf(m).filter(
      (q) =>
        new RegExp(`\\b${word}\\b`, "i").test(q.s) &&
        alikeUnits(q.unit, y.unit) &&
        (!!q.unit || !y.unit) &&
        q.v >= lo - (hi - lo) * 0.5 &&
        q.v <= hi + (hi - lo) * 0.5 &&
        // The number stands by its own word: "the target is -18 °C", "an 80 dB limit".
        (new RegExp(`\\b${word}\\b(?: (?:temp\\w*|level|value|is|was|of|at|set|to|for|the|it|a|shop|safe)){0,5} ?$`, "i").test(q.s.slice(0, q.at)) ||
          new RegExp(`^\\S{0,3}(?: \\S+)? ${word}\\b`, "i").test(q.s.slice(q.end))),
    ),
    vals = [...new Set(is.map((q) => q.v))];
  return vals.length === 1 ? { v: vals[0]!, dp: is[0]!.dp, word } : null;
}
const inBand = (b: Band, x: number): boolean => (x >= b.lo - 1e-9 && x <= b.hi + 1e-9) !== b.rest;
/** The average of a stretch. Where the write-up's own average counts a reading that isn't drawn, so does this one. */
function average(g: Graph, t: Track, b: Band): number | null {
  const X = g.val("x"),
    all = set<string[]>(g, "counts", []).includes(t.part),
    V = g.val(t.part),
    is = all ? V.flatMap((v, k) => (v === null || X[k] === null ? [] : [k])) : t.i,
    v = is.filter((k) => inBand(b, X[k]!)).map((k) => V[k]!);
  return v.length ? mean(v) : null;
}
/** The averages the write-up gives, by measure and stretch. */
const saidOf = (g: Graph) =>
  set<string[]>(g, "said", []).map((q) => {
    const [part, band, dp] = q.split("|");
    return { part: part!, band: Number(band), dp: Number(dp) };
  });
const dpOf = (g: Graph, t: Track, band: number): number => {
  const s = set<string[]>(g, "said", [])
    .map((q) => q.split("|"))
    .find((q) => q[0] === t.part && Number(q[1]) === band);
  return s ? Number(s[2]) : Math.min(t.dp, Math.max(...t.V.map(Math.abs)) >= 10 ? 0 : 1);
};
type Tip = { part: string; top: boolean; band: number; dp: number; k: number; v: number; x: number };
/** The highest or lowest reading of a measure that the write-up gives, over all of it or inside one stretch. */
const TIPS = new WeakMap<Graph, Tip[]>();
function tipsOf(g: Graph): Tip[] {
  const had = TIPS.get(g);
  if (had) return had;
  const X = g.val("x"),
    B = bandsOf(g),
    res = set<string[]>(g, "tips", []).flatMap((q): Tip[] => {
      const [part, way, band, dp] = q.split("|"),
        t = tracksOf(g).find((p) => p.part === part),
        b = B[Number(band)],
        is = t?.i.map((k, j) => ({ k, v: t.V[j]! })).filter((p) => !b || inBand(b, X[p.k]!)) ?? [];
      if (!is.length) return [];
      const top = way === "max",
        p = is.reduce((a, c) => ((top ? c.v > a.v : c.v < a.v) ? c : a));
      return [{ part: part!, top, band: Number(band), dp: Number(dp), k: p.k, v: p.v, x: X[p.k]! }];
    });
  TIPS.set(g, res);
  return res;
}
const clock = (g: Graph): Clock => {
  const X = g.val("x").filter((v): v is number => v !== null);
  return downward(g) ? { by: 1, unit: g.col("x")?.unit, word: g.col("x")?.unit ?? "" } : clockOf(g.col("x")?.unit, Math.max(...X) - Math.min(...X));
};
/** "at 12 min", "on night 5", "in week 3". */
const when = (g: Graph, x: number): string => (turning(g) ? onTurn(turning(g), number(x, 0)) : `at ${at(g, x)}`);
const at = (g: Graph, x: number): string => {
  const c = clock(g),
    v = x / c.by,
    w = turning(g);
  if (w) return `${w} ${number(x, 0)}`;
  return say(v, c.by > 1 ? (Number.isInteger(Math.round(v * 10) / 10) ? 0 : 1) : (g.col("x")?.dp ?? 0), c.unit);
};
/** "10 to 30 min": a stretch by where it starts and ends, to the whole steps of its clock. */
const bandSaid = (g: Graph, b: Band): string => {
  if (b.rest) return "the rest";
  if (turning(g)) return `${manyTurns(turning(g))} ${number(b.lo, 0)} to ${number(b.hi, 0)}`;
  const c = clock(g),
    n = (v: number) => (c.by > 1 ? Math.round(v / c.by) : v);
  return `${number(n(b.lo), c.by > 1 ? 0 : (g.col("x")?.dp ?? 0))} to ${say(n(b.hi), c.by > 1 ? 0 : (g.col("x")?.dp ?? 0), c.unit)}`;
};
/** The measure the title is about: the one it names first. */
const lead = (g: Graph): string => {
  const t = titleOf(g).toLowerCase(),
    named = partsOf(g)
      .map((p) => ({ p, at: t.indexOf(inWords(g, p).split(" ")[0]!) }))
      .filter((q) => q.at >= 0)
      .sort((a, b) => a.at - b.at);
  return named[0]?.p ?? partsOf(g)[0]!;
};
/** The measures that stand out: the one the title is about, and the other one too where the title sets both of them moving. */
const lit = (g: Graph): Set<string> => {
  const title = titleOf(g),
    t = title.toLowerCase(),
    one = lead(g),
    at = (p: string) => ({ name: inWords(g, p), at: t.indexOf(inWords(g, p).split(" ")[0]!) }),
    a = at(one);
  return new Set([one, ...partsOf(g).filter((p) => p !== one && a.at >= 0 && at(p).at > a.at && bothMove(title, a, at(p)))]);
};
const inTitle = (g: Graph, v: number, dp: number): boolean =>
  new RegExp(`(?<![\\d.])${number(v, dp).replace(".", "\\.")}(?!\\d|\\.\\d)`).test(titleOf(g));

/* ---------------- offers ---------------- */

/** One measure along numbered nights, weeks or laps, where the write-up gives an average of a stretch or the highest or the lowest of them all. */
function oneRun(t: Table, m: Material): Offer[] {
  const r = turnsIn(t, m);
  if (!r) return [];
  const o: Offer = {
      form: "curve",
      table: t.id,
      parts: { x: r.x.name, a: r.y.name },
      set: { kind: "tracks", turn: r.turn },
      says: `${low(wordsFor(r.y))} on every ${r.turn} in order, with the averages of the stretches you compare`,
    },
    rows = kept(t).filter((i) => has(r.x, i)),
    X = rows.map((i) => r.x.num![i]!),
    V = rows.map((i) => (has(r.y, i) ? r.y.num![i]! : null));
  return stretches(X, undefined, [{ part: "a", col: r.y, V, out: new Set() }], m, r.turn).bands.length ? [o] : [];
}
function runOf(t: Table, m: Material): { x: Col; down: boolean; ys: Col[] } | null {
  const cs = measures(t),
    rows = kept(t);
  if (rows.length < 12 || cs.length < 3) return null;
  const x = cs.find((c) => {
    const n = plainName(c.name);
    return (
      (DOWN.test(n) || CLOCK.test(n) || ALONG.test(n)) &&
      !NOT_X.test(n) &&
      runs(c, rows) !== 0 &&
      new Set(rows.map((i) => c.num![i])).size > rows.length * 0.9
    );
  });
  if (!x || thingsIn(t, x, m)) return null;
  const ys = cs.filter((c) => c !== x && rows.filter((i) => has(c, i)).length >= rows.length * 0.5),
    said = ys
      .map((c) => ({ c, n: spoken(c, m) }))
      .filter((q) => q.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 4)
      .map((q) => q.c),
    use = ys.filter((c) => said.includes(c));
  return use.length >= 2 ? { x, down: DOWN.test(plainName(x.name)), ys: use } : null;
}
export const tracks: Kind = {
  offers(t, m) {
    const r = force(t, m) ? null : runOf(t, m);
    if (!r) return force(t, m) ? [] : oneRun(t, m);
    const names = r.ys.map((c) => low(wordsFor(c)));
    return [
      {
        form: "curve",
        table: t.id,
        parts: { x: r.x.name, ...Object.fromEntries(r.ys.map((c, k) => [PARTS[k]!, c.name])) },
        set: { kind: "tracks", ...(r.down ? { down: true } : {}) },
        says: `${names.slice(0, -1).join(", ")} and ${names.at(-1)}, ${r.down ? "side by side down one depth" : `one over the other along the same ${low(wordsFor(r.x).split(" ")[0]!)}`}`,
      } satisfies Offer,
    ];
  },
  made(f, o, words, m) {
    const t = m.tables.find((q) => q.id === o.table),
      x = t && colOf(t, o.parts.x);
    if (!t || !x) return { miss: "no such table" };
    const parts = PARTS.filter((p) => o.parts[p]),
      cols = parts.map((p) => colOf(t, o.parts[p])!),
      rows = kept(t)
        .filter((i) => has(x, i))
        .sort((a, b) => x.num![a]! - x.num![b]!)
        .slice(0, 6000),
      X = rows.map((i) => x.num![i]!),
      notes: string[] = [];
    const ys = cols.map((col, k) => {
        const V = rows.map((i) => (has(col, i) ? col.num![i]! : null));
        return { part: parts[k]!, col, V, out: new Set(strays(V, m)) };
      }),
      turn = typeof o.set?.turn === "string" ? o.set.turn : undefined,
      B = stretches(X, clockUnit(x), ys, m, turn),
      S: NonNullable<Offer["set"]> = { ...o.set },
      gone = ys.reduce((n, y) => n + y.out.size, 0);
    for (const y of ys) if (y.out.size) S[`out_${y.part}`] = [...y.out];
    if (B.bands.length) {
      S.bands = B.bands.flatMap((b) => [b.lo, b.hi]);
      S.bandNames = B.bands.map((b) => b.name);
      if (B.counts.length) S.counts = B.counts;
      if (B.said.length) S.said = B.said.map((q) => `${q.part}|${q.band}|${q.dp}`);
    }
    if (gone)
      notes.push(
        // With two things drawn, a reader looks for the false one in both.
        gone === 1 ? `One false reading of ${low(wordsFor(ys.find((y) => y.out.size)!.col))} is left out` : `${gone} false readings are left out`,
      );
    for (const y of ys.filter((q) => B.counts.includes(q.part)))
      notes.push(
        `The averages of ${low(wordsFor(y.col))} count the reading of ${[...y.out].map((i) => number(y.V[i]!, y.col.dp)).join(" and ")} that isn't drawn, as the write-up's do`,
      );
    for (const y of ys) {
      const n = y.V.filter((v) => v === null).length;
      if (n) notes.push(`${n === 1 ? "One place has" : `${number(n, 0)} places have`} no reading of ${low(wordsFor(y.col))} in the file`);
    }
    const data = { rows: rows.length, cols: [column("x", X, x.dp, clockUnit(x)), ...ys.map((y) => column(y.part, y.V, y.col.dp, y.col.unit))] },
      names: Record<string, string> = {
        x: x.unit || !clockUnit(x) ? cap(wordsFor(x)) : "Time",
        row: turn ?? "reading",
        rows: turn ? manyTurns(turn) : "readings",
        ...Object.fromEntries(ys.map((y) => [y.part, cap(wordsFor(y.col))])),
      };
    const g0 = bare(S, data),
      says = saysOf(m),
      tips: string[] = [];
    for (const y of ys)
      for (const [way, re] of [
        ["max", /\b(?:peak\w*|high(?:est)?|max\w*|top\w*|most|reach\w*|up to|rose to)\b/i],
        ["min", /\b(?:lowest|min\w*|least|smallest|down to|fell to|dropped to|dip\w*)\b/i],
      ] as const) {
        for (const band of [-1, ...B.bands.flatMap((b, k) => (b.rest ? [] : [k]))]) {
          const p = tipsOf(bare({ ...S, tips: [`${y.part}|${way}|${band}|${y.col.dp}`] }, data))[0],
            w =
              p &&
              says.find(
                (q) =>
                  re.test(q.s) &&
                  alikeUnits(q.unit, y.col.unit) &&
                  agrees(p.v, q) &&
                  q.v !== 0 &&
                  (speaksOf(q.s, y.col) || (q.unit !== undefined && y.col.unit !== undefined)),
              );
          if (w) {
            tips.push(`${y.part}|${way}|${band}|${w.dp}`);
            break;
          }
        }
      }
    void g0;
    if (tips.length) S.tips = tips;
    const held = turn && ys.length === 1 ? heldIn(words.title, ys[0]!.col, ys[0]!.V, m) : null;
    if (held) Object.assign(S, { held: held.v, heldDp: held.dp, heldWord: held.word });
    return finish(f, { t, data, names, set: S, notes, y: ys.map((y) => y.part) }, words, wordsBy(m));
  },
  facts(g) {
    const T = tracksOf(g),
      B = bandsOf(g),
      tips = tipsOf(g),
      first = lead(g),
      order = [...T].sort((a, b) => Number(b.part === first) - Number(a.part === first)),
      out: Vouched[] = [],
      c = clock(g);
    for (const q of tips) {
      const t = T.find((p) => p.part === q.part)!;
      out.push(
        {
          key: `tip:${q.part}:${q.top ? "max" : "min"}`,
          value: q.v,
          dp: t.dp,
          unit: t.unit,
          says: `${q.top ? "peak peaks highest most" : "lowest least"} ${inWords(g, q.part)}`,
        },
        {
          key: `tipAt:${q.part}:${q.top ? "max" : "min"}`,
          value: q.x / c.by,
          dp: g.col("x")?.dp ?? 0,
          unit: c.unit,
          says: `where ${inWords(g, q.part)} was ${q.top ? "highest" : "lowest"}`,
        },
      );
    }
    for (const t of order)
      B.forEach((b, k) => {
        const v = average(g, t, b);
        if (v !== null)
          out.push({
            key: `mean:${t.part}:${k}`,
            value: v,
            dp: Math.max(t.dp, 1),
            unit: t.unit,
            says: `average ${inWords(g, t.part)} ${b.name} ${k ? "to at the end by the end" : "from at the start"}`,
          });
      });
    for (const t of order) {
      const [a, b] = B.map((q) => average(g, t, q));
      if (a !== undefined && b !== undefined && a !== null && b !== null)
        out.push(
          {
            key: `gap:${t.part}`,
            value: b - a,
            dp: Math.max(t.dp, 1),
            unit: t.unit,
            says: `${b > a ? "more rose climbed" : "less fell dropped"} by ${inWords(g, t.part)}`,
          },
          ...(a
            ? [
                {
                  key: `share:${t.part}`,
                  value: (b / a - 1) * 100,
                  dp: 1,
                  unit: "%",
                  says: `${b > a ? "more rose climbed" : "less fell dropped"} ${inWords(g, t.part)}`,
                },
              ]
            : []),
        );
    }
    const line = heldTo(g);
    if (line) out.push({ key: "held", value: line.v, dp: line.dp, unit: order[0]!.unit, says: `${line.word} it was held to` });
    B.forEach((b, k) => {
      if (b.rest) return;
      out.push(
        { key: `from:${k}`, value: b.lo / c.by, dp: c.by > 1 ? 0 : (g.col("x")?.dp ?? 0), unit: c.unit, says: `from start of ${b.name} ${c.word}` },
        { key: `to:${k}`, value: b.hi / c.by, dp: c.by > 1 ? 0 : (g.col("x")?.dp ?? 0), unit: c.unit, says: `to end of ${b.name} ${c.word}` },
        { key: `long:${k}`, value: Math.round((b.hi - b.lo) / c.by), dp: 0, unit: c.unit, says: `${c.word} long ${b.name}` },
      );
    });
    const X = g.val("x").filter((v): v is number => v !== null),
      end = Math.max(...X) / c.by,
      whole = c.by > 1 ? Math.round(end) : end;
    out.push(
      { key: "span", value: whole, dp: c.by > 1 ? 0 : (g.col("x")?.dp ?? 0), unit: c.unit, says: `${c.word} in all the whole of it over` },
      ...order.flatMap((t): Vouched[] => [
        { key: `most:${t.part}`, value: Math.max(...t.V), dp: t.dp, unit: t.unit, says: `highest ${inWords(g, t.part)}` },
        { key: `least:${t.part}`, value: Math.min(...t.V), dp: t.dp, unit: t.unit, says: `lowest ${inWords(g, t.part)}` },
      ]),
      { key: "rows", value: g.n, dp: 0, says: "readings in all" },
    );
    return out;
  },
  draw(f, s, g) {
    if (downward(g)) depth(f, s, g);
    else time(f, s, g);
  },
  tile(f, s, g) {
    const T = tracksOf(g),
      X = g.val("x"),
      B = downward(g) ? foremost(g) : [],
      H = s.tall ?? s.w * 0.75,
      bright = lit(g),
      xs = X.filter((v): v is number => v !== null),
      lo = Math.min(...xs),
      hi = Math.max(...xs),
      down = downward(g),
      pad = 8,
      marks: Hot[] = [];
    s.h = H;
    T.forEach((t, k) => {
      const [a, b] = ends(t),
        on = bright.has(t.part);
      if (down) {
        const w = (s.w - pad * 2 - 14 * (T.length - 1)) / T.length,
          x0 = pad + k * (w + 14),
          x = scale(Math.min(a, 0), b, x0, x0 + w),
          y = scale(lo, hi, pad, H - pad),
          lines = (dark: boolean) =>
            t.i.map((i, j) => (B.some((q) => inBand(q, X[i]!)) === dark ? `M${r1(x0)} ${r1(y(X[i]!))}H${r1(x(t.V[j]!))}` : "")).join("");
        fine(s, "marks", "soft", lines(false), 1.5);
        fine(s, "finding", "strong", lines(true), 2.2);
        t.i.forEach((i, j) => marks.push({ x: x(t.V[j]!), y: y(X[i]!), k: i, shade: B.some((q) => inBand(q, X[i]!)) ? "strong" : "soft" }));
        return;
      }
      const h = (H - pad * 2 - 10 * (T.length - 1)) / T.length,
        y0 = pad + k * (h + 10),
        x = scale(lo, hi, pad, s.w - pad),
        y = scale(a, b, y0 + h, y0),
        pts = t.i.map((i, j): P => [x(X[i]!), y(t.V[j]!)]);
      fine(
        s,
        on ? "finding" : "marks",
        on ? "strong" : "soft",
        joined(
          thinned(
            pts.filter((q, j) => {
              /* A few readings of hundreds that drop and come straight back would be all a small picture showed. */ if (
                pts.length < 200 ||
                tipsOf(g).some((v) => v.k === t.i[j])
              )
                return true;
              const by = pts
                .slice(Math.max(0, j - 4), j + 5)
                .map((v) => v[1])
                .sort((u, v) => u - v);
              return Math.abs(q[1] - by[Math.floor(by.length / 2)]!) < 25;
            }),
            pts.length > 200 ? 5 : 1,
            0.6,
          ),
        ),
        on ? 2.6 : 1.8,
      );
      bandsOf(g).forEach((q) => {
        const v = q.rest ? null : average(g, t, q);
        if (v !== null) s.line("finding", `M${r1(x(q.lo))} ${r1(y(v))}H${r1(x(q.hi))}`, "gx-span");
      });
      pts.forEach((p, j) => {
        if (j % Math.max(1, Math.floor(pts.length / 200)) === 0) marks.push({ x: p[0], y: p[1], k: t.i[j]!, shade: on ? "strong" : "soft" });
      });
    });
    answers(s, f, g, uniq(marks), []);
  },
  gone: (g) => !tracksOf(g).some((t) => t.i.length),
  count(g, brief) {
    const n = g.n,
      down = downward(g),
      unit = g.col("x")?.unit,
      X = g.val("x").filter((v): v is number => v !== null),
      steps = X.slice(1)
        .map((v, i) => v - X[i]!)
        .sort((a, b) => a - b),
      step = steps[Math.floor(steps.length / 2)] ?? 0,
      even = steps.length > 4 && steps.filter((v) => Math.abs(v - step) < 1e-6).length > steps.length * 0.95,
      every =
        even && step > 0
          ? (step === 1 && { s: "every second", min: "every minute", h: "every hour" }[unit ?? ""]) || `every ${say(step, g.col("x")?.dp ?? 0, unit)}`
          : "",
      avg = bandsOf(g).some((b) => !b.rest) && !down;
    if (down)
      return brief
        ? `Each line is one sample${every ? `, ${every}` : ""}.`
        : `${number(n, 0)} samples${every ? `, one ${every} down` : ""}. A longer line is more of it.`;
    if (turning(g)) return `One dot a ${turning(g)}.${avg ? " Thick lines are averages." : ""}`;
    return brief
      ? `${number(n, 0)} readings.${avg ? " Thick lines are averages." : ""}`
      : `A dot is one reading${every ? `, ${every}` : ""}.${avg ? " The thick lines are averages." : ""}`;
  },
  speak(g) {
    const T = tracksOf(g),
      B = bandsOf(g),
      tips = tipsOf(g);
    return `${number(g.n, 0)} ${turning(g) ? manyTurns(turning(g)) : "readings"}, from ${at(g, Math.min(...g.val("x").filter((v): v is number => v !== null)))} to ${at(g, Math.max(...g.val("x").filter((v): v is number => v !== null)))}. ${T.map(
      (t) => {
        const avgs = B.flatMap((b, k) => {
            const v = average(g, t, b);
            return v === null ? [] : [`${say(v, dpOf(g, t, k), t.unit)} on average ${b.rest ? "in the rest" : `from ${bandSaid(g, b)}`}`];
          }),
          own = tips.filter((q) => q.part === t.part).map((q) => `${q.top ? "highest" : "lowest"} ${say(q.v, q.dp, t.unit)} ${when(g, q.x)}`);
        return `${g.name(t.part)}: ${[...own, ...avgs, ...(own.length || avgs.length ? [] : [`from ${say(Math.min(...t.V), t.dp, t.unit)} to ${say(Math.max(...t.V), t.dp, t.unit)}`])].join(", ")}`;
      },
    ).join(". ")}.`;
  },
  table(g) {
    const T = tracksOf(g),
      B = bandsOf(g),
      X = g.val("x"),
      heads = ["", ...T.map((t) => g.title(t.part))],
      cell = (t: Track, i: number): string => {
        const j = t.i.indexOf(i);
        return j < 0 ? "" : number(t.V[j]!, t.dp);
      },
      unit = clock(g),
      sum = B.map((b, k) => [
        `Average, ${bandSaid(g, b)}`,
        ...T.map((t) => {
          const v = average(g, t, b);
          return v === null ? "" : number(v, dpOf(g, t, k));
        }),
      ]);
    const tips = tipsOf(g).map((q) => [
        `${q.top ? "Highest" : "Lowest"}, ${when(g, q.x)}`,
        ...T.map((t) => (t.part === q.part ? number(q.v, q.dp) : cell(t, q.k))),
      ]),
      all = g.n <= 60,
      xs = X.filter((v): v is number => v !== null),
      lo = Math.min(...xs),
      hi = Math.max(...xs),
      step = [1, 2, 5, 10, 15, 20, 30, 50, 60, 100, 200, 500, 1000].find((q) => (hi - lo) / unit.by / q <= 12) ?? (hi - lo) / unit.by / 10;
    const parts = all
      ? X.map((v, i) => [at(g, v ?? 0), ...T.map((t) => cell(t, i))])
      : Array.from({ length: Math.ceil((hi - lo) / unit.by / step) }, (_, k) => {
          const a = lo + k * step * unit.by,
            b = a + step * unit.by;
          return [
            `Average, ${number(a / unit.by, 0)} to ${say(b / unit.by, 0, unit.unit)}`,
            ...T.map((t) => {
              const v = t.i.flatMap((i, j) => (X[i]! >= a && X[i]! < b ? [t.V[j]!] : []));
              return v.length ? number(mean(v), Math.min(1, Math.max(t.dp, 1))) : "";
            }),
          ];
        });
    const line = heldTo(g);
    return {
      heads: [g.name("x"), ...heads.slice(1)],
      rows: [...tips, ...sum, ...(line ? [[cap(line.word), number(line.v, line.dp)]] : []), ...parts],
    };
  },
  press(g, k) {
    const T = tracksOf(g),
      X = g.val("x")[k]!,
      first = lead(g);
    return {
      title: at(g, X),
      rows: T.flatMap((t) => {
        const j = t.i.indexOf(k);
        return j < 0
          ? []
          : [{ shade: t.part === first ? ("strong" as const) : ("soft" as const), text: `${g.name(t.part)} ${say(t.V[j]!, t.dp, t.unit)}` }];
      }),
    };
  },
  own(g) {
    const T = tracksOf(g),
      B = bandsOf(g),
      first = T.find((t) => t.part === lead(g))!,
      tip = tipsOf(g).find((q) => q.part === first.part) ?? tipsOf(g)[0];
    if (tip && (downward(g) || !B.length))
      return `${g.name(tip.part)} was ${tip.top ? "highest" : "lowest"} ${when(g, tip.x)}, ${say(tip.v, tip.dp, T.find((t) => t.part === tip.part)!.unit)}`;
    const [a, b] = B.map((q) => average(g, first, q));
    if (a !== undefined && b !== undefined && a !== null && b !== null)
      return `${g.name(first.part)} went from ${say(a, dpOf(g, first, 0))} to ${say(b, dpOf(g, first, 1), first.unit)}`;
    if (a !== undefined && a !== null) return `${g.name(first.part)} averaged ${say(a, dpOf(g, first, 0), first.unit)} from ${bandSaid(g, B[0]!)}`;
    return `${g.name(first.part)} ran from ${say(Math.min(...first.V), first.dp)} to ${say(Math.max(...first.V), first.dp, first.unit)}`;
  },
  means(g, a) {
    const t = a.title ?? titleOf(g),
      T = tracksOf(g),
      B = bandsOf(g),
      low1 = t.toLowerCase();
    if (T.length < (turning(g) ? 1 : 2) || T.some((q) => q.i.length < 6)) return [{ rule: "M7", what: "fewer than two measures with readings" }];
    // "Below its target": the last stretch the picture gives an average for is on that side of the line, or the title doesn't stand.
    const line = heldTo(g),
      side = line
        ? new RegExp(`\\b(below|under|within|above|over|past|beyond)\\b[^,.;]{0,24}\\b${line.word}\\b`, "i").exec(t)?.[1]?.toLowerCase()
        : null;
    if (line && side) {
      const v = B.map((b) => average(g, T[0]!, b)).filter((q): q is number => q !== null),
        under = /below|under/.test(side);
      if (side !== "within" && v.length && !v.some((q) => (under ? q <= line.v : q >= line.v)))
        return [{ rule: "M11", what: `the title says ${side} the ${line.word}, and no average is on that side of ${number(line.v, line.dp)}` }];
    }
    // "Heart rate climbed while power fell": each measure's own word, held against its own averages.
    if (B.length === 2 && !B[1]!.rest)
      for (const q of T) {
        const n = inWords(g, q.part),
          j = low1.indexOf(n),
          after = j < 0 ? "" : low1.slice(j + n.length).split(/\b(?:while|as|and|but|when)\b/)[0]!,
          up = /\b(?:rose|climb\w*|grew|went up|increas\w*|drift\w* up|higher)\b/.test(after),
          down = /\b(?:fell|drop\w*|sank|went down|decreas\w*|slid|lower)\b/.test(after),
          [x0, x1] = B.map((b) => average(g, q, b));
        if (up !== down && x0 !== null && x1 !== null && x0 !== undefined && x1 !== undefined && (up ? x1 <= x0 : x1 >= x0))
          return [{ rule: "M11", what: `the title says ${n} ${up ? "rose" : "fell"}, and it went from ${number(x0, 1)} to ${number(x1, 1)}` }];
      }
    return [];
  },
};

/* ---------------- drawing ---------------- */

type Hot = { x: number; y: number; k: number; shade: "strong" | "soft" };
/** One place for the arrow keys at each step along: the marks of one moment say the same record. */
const uniq = (m: Hot[]): Hot[] => m;
/** The ends of a measure's own scale: a little air, and nothing at all as its start only where the readings come near it. */
const ends = (t: Track): [number, number] => {
  const lo = Math.min(...t.V),
    hi = Math.max(...t.V),
    a = lo > 0 && lo < hi * 0.3 ? 0 : lo;
  return [a, hi === a ? a + 1 : hi];
};
/** A word on a unit, where a number wants one under it: "beats a min" for bpm. */
const UNITS: Record<string, string> = { bpm: "beats a min", w: "watts", rpm: "turns a min", v: "volts", "\u00b0c": "\u00b0C" };
const unitSaid = (u?: string): string => (u ? (UNITS[u.toLowerCase()] ?? u) : "");

/** How high the line that joins the readings runs at a place along it, or null beyond its ends. */
function lineAt(pts: readonly P[], x: number): number | null {
  const k = pts.findIndex((p, i) => i > 0 && pts[i - 1]![0] <= x && p[0] >= x);
  if (k < 0) return null;
  const [a, b] = [pts[k - 1]!, pts[k]!];
  return b[0] === a[0] ? a[1] : a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}
function time(f: Parameters<Kind["draw"]>[0], s: Scene, g: Graph): void {
  const T = tracksOf(g),
    X = g.val("x"),
    B = bandsOf(g),
    bright = lit(g),
    z = s.tag,
    big = s.phone ? 21 : 25,
    xs = X.filter((v): v is number => v !== null),
    lo = Math.min(...xs),
    c = clock(g),
    end0 = Math.max(...xs),
    stepx = xs.length > 1 ? (end0 - lo) / (xs.length - 1) : 0,
    /* A reading over a clock stands for the time up to the next one. A night's stands for that night, so its average reaches half a step each way. */ half =
      turning(g) ? 0.35 : 0,
    hi = end0 + (half ? half : stepx),
    avg = T.map((t) => B.map((b) => (b.rest ? null : average(g, t, b))));
  const text = (t: Track, k: number, v: number) => number(v, dpOf(g, t, k)),
    last = B.length - 1,
    lastW =
      B.length && !B[last]!.rest
        ? Math.max(
            ...T.map((t, k) =>
              avg[k]![last] === null ? 0 : Math.max(s.m(text(t, last, avg[k]![last]!), big, "f"), s.m(unitSaid(t.unit), tickSize(s), "r")),
            ),
          ) + 12
        : 0,
    toEnd = B.length > 0 && B[last]!.hi >= end0 - (hi - lo) * 0.06,
    line = heldTo(g),
    held = (t: Track): [number, number] => {
      const [a, b] = ends(t);
      return line ? [Math.min(a, line.v), Math.max(b, line.v)] : [a, b];
    },
    yt = T.map((t) => {
      const [a, b] = held(t),
        q = ticks(a, b, 3);
      return q.length > 3 ? q.filter((_, k) => k % 2 === (q.length - 1) % 2) : q;
    }),
    left = Math.max(...yt.map((q) => leftRoom(s, q))),
    right = s.w - (toEnd ? lastW : 6),
    x = scale(lo - half, hi, left + 2, right),
    h = T.length > 2 ? (s.phone ? 84 : 96) : s.phone ? 116 : 132,
    /* The only track there is has room over its readings for the numbers of its averages. */ over = turning(g) ? (s.phone ? 22 : 26) : 0,
    head = z * LEAD + 12 + over,
    gapY = 20,
    tops = T.map((_, k) => k * (h + head + gapY) + head),
    foot = tops.at(-1)! + h,
    timed = c.by > 1 || /^(?:s|min)$/.test(c.unit ?? ""),
    xt = timed ? clockTicks(lo, hi, c, s.phone) : ticks(lo, hi, s.phone ? 4 : 7),
    marks: Hot[] = [];
  for (const t of xt) if (t.v > lo) s.line("ground", `M${r1(x(t.v))} ${r1(tops[0]!)}V${r1(foot)}`, "gx-grid");
  s.h = footAxis(s, x, xt, foot, left, right, timed ? "" : g.title("x"));
  const n = Math.max(...T.map((t) => t.i.length)),
    rad = n > 700 ? (s.phone ? 1.05 : 1.25) : n > 240 ? 1.5 : 2;
  T.forEach((t, k) => {
    const on = bright.has(t.part),
      [a, b] = held(t),
      y = scale(a, b, tops[k]! + h, tops[k]!),
      pts = t.i.map((i, j): P => [x(X[i]!), y(t.V[j]!)]),
      shade = on ? ("strong" as const) : ("soft" as const);
    leftAxis(s, y, yt[k]!, left, right, "", 0);
    const u = toEnd && avg[k]![last] !== null ? "" : unitSaid(t.unit);
    s.write("groups>marks", [{ text: `${g.name(t.part)}${u ? `, ${u}` : ""}`, weight: "b" }], 0, tops[k]! - head, "start");
    if (n <= 240) s.line("marks", joined(pts), `gx-run gx-s-${shade}`);
    if (line) {
      s.line("guides", `M${r1(left)} ${r1(y(line.v))}H${r1(right)}`, "gx-dots");
      s.room.line([left, y(line.v)], [right, y(line.v)], 1.5, true);
      if (pts.length < 90) for (let j = 1; j < pts.length; j++) s.room.line(pts[j - 1]!, pts[j]!, 1.5);
    }
    specks(s, "marks", shade, pts, rad);
    pts.forEach((p, j) => marks.push({ x: p[0], y: p[1], k: t.i[j]!, shade }));
    // The average of a stretch lies over its readings, and its number stands clear of them.
    B.forEach((q, j) => {
      const v = avg[k]![j];
      if (v === null || v === undefined) return;
      const x0 = x(q.lo - half),
        x1 = Math.min(right, x(q.hi + (half || stepx))),
        Y = y(v);
      s.line("finding", `M${r1(x0)} ${r1(Y)}H${r1(x1)}`, "gx-span");
      s.room.line([x0, Y], [x1, Y], 2);
      const loud =
          inTitle(g, v, dpOf(g, t, j)) ||
          !/\d/.test(titleOf(g)) ||
          !B.some((_, i) => T.some((r, l) => avg[l]![i] != null && inTitle(g, avg[l]![i]!, dpOf(g, r, i)))),
        num = { text: text(t, j, v), size: loud ? big : 18, weight: "f" as const };
      if (j === last && toEnd) {
        beside(
          s,
          "finding",
          [num, ...(t.unit ? [{ text: unitSaid(t.unit), size: tickSize(s), tone: "muted" as const }] : [])],
          x1 + 10,
          Math.max(tops[k]! + 8, Math.min(tops[k]! + h - 10, Y + (t.unit ? 5 : 0))),
        );
        return;
      }
      const box: Box = { x: left, y: tops[k]! - 14 - over, w: right - left, h: h + 14 + over },
        size = s.size([num]),
        span1 = (from: number) => {
          const o = [
            ...pts.filter((p) => p[0] >= from - 3 && p[0] <= from + size.w + 3).map((p) => p[1]),
            ...(over ? [lineAt(pts, from - 4), lineAt(pts, from + size.w + 4)].filter((v) => v !== null) : []),
          ].sort((p, r) => p - r);
          return {
            up: Math.min(Y - 4, o[Math.floor(o.length * 0.01)] ?? Y) - size.h - 1,
            dn: Math.max(Y + 3, o[Math.ceil(o.length * 0.99) - 1] ?? Y) + 3,
          };
        },
        spot =
          [
            x0 + 2,
            x1 - size.w,
            (x0 + x1 - size.w) / 2,
            ...(over ? Array.from({ length: 13 }, (_, i) => x0 + ((x1 - x0 - size.w) * (i - 3)) / 6) : []),
          ]
            .flatMap((from): P[] => {
              const q = span1(from);
              return [
                [from, q.up],
                [from, q.dn],
              ];
            })
            .filter(
              ([a1, b1]) =>
                a1 >= box.x &&
                a1 + size.w <= box.x + box.w &&
                b1 >= box.y &&
                b1 + size.h <= box.y + box.h &&
                s.room.free({ x: a1, y: b1, w: size.w, h: size.h }, 1),
            )
            .sort((p, r) => Math.abs(p[1] + size.h / 2 - Y) - Math.abs(r[1] + size.h / 2 - Y))[0] ??
          ([x0 + 2, Math.max(box.y, span1(x0 + 2).up)] as P);
      s.write("finding", [num], spot[0]!, spot[1]!, "start", { halo: true });
    });
    if (line)
      s.lineName(
        `${line.word} ${say(line.v, line.dp, t.unit)}`,
        Array.from({ length: 40 }, (_, j): P => [left + ((right - left) * (j + 1)) / 41, y(line.v)]),
        { x: left, y: tops[k]! - 14, w: right - left, h: h + 18 },
      );
    for (const q of tipsOf(g).filter((p) => p.part === t.part)) {
      const px = x(q.x),
        py = y(q.v);
      pin(s, "finding", px, py);
      if (
        !s.callout(
          "finding",
          told(s, number(q.v, q.dp), when(g, q.x), inTitle(g, q.v, q.dp)),
          { x: px, y: py, r: 7 },
          { x: left, y: tops[k]! - 14, w: right - left, h: h + 18 },
          { far: 90, near: 4, prefer: [0, q.top ? -1 : 1], only: true },
        )
      )
        under(s, `${g.name(t.part)} was ${q.top ? "highest" : "lowest"} ${when(g, q.x)}, ${say(q.v, q.dp, t.unit)}`, true);
    }
  });
  const step = Math.max(1, Math.floor(marks.length / 3000));
  answers(
    s,
    f,
    g,
    step > 1 ? marks.filter((_, i) => i % step === 0) : marks,
    tipsOf(g).map((q) => q.k),
  );
  if (c.by > 1) s.asides.push(`The clock along the bottom is in ${c.word}; the file has ${c.by === 60 ? "seconds" : "minutes"}`);
}

/** Down a core or a water column: the surface at the top, a level line for every sample, and the stretch the finding is about dark in every measure at once. */
function depth(f: Parameters<Kind["draw"]>[0], s: Scene, g: Graph): void {
  const T = tracksOf(g),
    X = g.val("x"),
    B = foremost(g),
    z = s.tag,
    ts = tickSize(s),
    xs = X.filter((v): v is number => v !== null),
    lo = Math.min(0, ...xs),
    hi = Math.max(...xs),
    n = xs.length,
    unit = g.col("x")?.unit,
    yt = ticks(lo, hi, 5).map((t, k, all) => (k === all.length - 1 && unit ? { v: t.v, text: say(t.v, 0, unit) } : t)),
    left = leftRoom(s, yt) + 4,
    gap = s.phone ? 18 : 34,
    w = (s.w - EDGE - left - gap * (T.length - 1)) / T.length,
    headOf = (t: Track) => `${g.name(t.part)}${t.unit && !g.name(t.part).includes(t.unit) ? `, ${t.unit}` : ""}`,
    hz = T.every((t) =>
      headOf(t)
        .split(" ")
        .every((q) => s.m(q, z, "b") <= w),
    )
      ? z
      : Math.max(11, Math.min(ts, z - 2)),
    heads = T.map((t) => {
      const q = headOf(t).split(" "),
        rows: string[] = [];
      if (hz === z) return fitRows(s, headOf(t), w, "b", 2);
      for (const v of q) {
        const last = rows.at(-1);
        if (last !== undefined && s.m(`${last} ${v}`, hz, "b") <= w) rows[rows.length - 1] = `${last} ${v}`;
        else rows.push(v);
      }
      return rows.length <= 2 && rows.every((r) => s.m(r, hz, "b") <= w + 6) ? rows : fitRows(s, headOf(t), (w * z) / hz, "b", 2);
    }),
    top = Math.max(...heads.map((q) => q.length)) * z * LEAD + 16,
    H = Math.max(s.phone ? 330 : 360, Math.min(n * 5, s.phone ? 420 : 470)),
    foot = top + H,
    y = scale(lo, hi, top, foot),
    hot = (v: number) => B.some((b) => inBand(b, v)),
    marks: Hot[] = [],
    tips = tipsOf(g),
    width = Math.min(3, Math.max(1.3, (H / n) * 0.42));
  for (const t of yt) s.write("ground", [{ text: t.text, size: ts, tone: "muted", tick: true }], left - 10, y(t.v) - ts * 0.62, "end");
  s.write("ground", [{ text: s.phone ? "Depth" : g.name("x"), size: ts, tone: "muted" }], 0, top - ts * LEAD - 12, "start");
  T.forEach((t, k) => {
    const x0 = left + k * (w + gap),
      [, b] = ends(t),
      a = Math.min(0, ...t.V),
      x = scale(a, b, x0, x0 + w - (tips.some((q) => q.part === t.part && q.top) ? 8 : 4));
    s.write(
      "groups>marks",
      heads[k]!.map((text) => ({ text, size: hz, weight: "b" as const })),
      x0,
      top - 12 - heads[k]!.length * z * LEAD,
      "start",
    );
    s.line("ground", `M${r1(x0)} ${r1(top - 4)}V${r1(foot + 4)}`, "gx-axis");
    const xt = ticks(a, b, s.phone ? 2 : 3);
    s.h = Math.max(s.h, footAxis(s, x, xt, foot, x0, x0 + w, ""));
    const d = (on: boolean) => t.i.map((i, j) => (hot(X[i]!) === on ? `M${r1(x0)} ${r1(y(X[i]!))}H${r1(x(t.V[j]!))}` : "")).join("");
    fine(s, "marks", "soft", d(false), width);
    fine(s, B.length ? "finding" : "marks", "strong", d(true), width * 1.25);
    if (B.length) s.add("marks", `<path class="gx-l gx-fine gx-s-soft gx-till-finding" style="--w:${r1(width)}px" d="${d(true)}"/>`);
    t.i.forEach((i, j) => {
      const px = x(t.V[j]!),
        py = y(X[i]!);
      for (let q = x0 + 4; q < px; q += 8) s.room.dot(q, py, 0.5);
      s.room.dot(px, py);
      marks.push({ x: px, y: py, k: i, shade: hot(X[i]!) ? "strong" : "soft" });
    });
    const plot: Box = { x: x0 + 4, y: top - 4, w: Math.min(w, s.w - EDGE - x0 - 4), h: H + 8 };
    for (const q of tips.filter((p) => p.part === t.part)) {
      const px = x(q.v),
        py = y(q.x);
      s.room.hold({ x: px - 6, y: py - 6, w: 12, h: 12 }, "mark");
      pin(s, "finding", px, py, s.phone ? 4 : 4.6);
      const make = told(
        s,
        say(q.v, q.dp, t.unit === "%" ? "%" : undefined),
        when(g, q.x),
        inTitle(g, q.v, q.dp) || !/\d/.test(titleOf(g).replace(bandSaid(g, B[0] ?? { lo: 0, hi: 0, rest: false, name: "" }), "")),
      );
      if (!s.callout("finding", make, { x: px, y: py, r: 6 }, plot, { far: 110, near: 5, prefer: [q.top ? 0.4 : 1, q.top ? -0.9 : 0], only: true })) {
        // In a notch between longer lines the number stands just past the ends of its neighbours, where the lines have stopped.
        const num = { text: say(q.v, q.dp, t.unit === "%" ? "%" : undefined), size: 18, weight: "f" as const },
          size = s.size([num]),
          past = Math.max(px + 8, ...t.i.flatMap((i, j) => (Math.abs(y(X[i]!) - py) < size.h / 2 + 1 ? [x(t.V[j]!) + 8] : [])));
        if (!q.top && past + size.w <= x0 + w + (k < T.length - 1 ? gap - 6 : 0)) {
          s.line("guides>finding", `M${r1(px + 6)} ${r1(py)}H${r1(past - 4)}`, "gx-lead");
          s.write("finding", [num], past, py - size.h / 2, "start", { halo: true });
        } else under(s, `${g.name(t.part)} was ${q.top ? "highest" : "lowest"} ${when(g, q.x)}, ${say(q.v, q.dp, t.unit)}`);
      }
    }
    // What it averaged there, beside the ends of the dark lines, and what it averaged elsewhere said under them all.
    const all = bandsOf(g);
    for (const b of B) {
      const j = all.findIndex((q) => q.lo === b.lo && q.hi === b.hi && !q.rest),
        v = average(g, t, b),
        sd = saidOf(g).find((q) => q.part === t.part && q.band === j);
      if (!sd || v === null) continue;
      const text = number(v, sd.dp),
        num = [{ text, size: s.phone ? 18 : 22, weight: "f" as const }, { text: "on average" }],
        short1 = [num[0]!],
        ends1 = t.i.flatMap((i, q) => (hot(X[i]!) ? [{ y: y(X[i]!), x: x(t.V[q]!) }] : [])),
        mid = (y(b.lo) + y(b.hi)) / 2;
      for (const lines of [num, short1]) {
        const size = s.size(lines),
          reach = Math.max(...ends1.filter((q) => Math.abs(q.y - mid) < size.h / 2 + 3).map((q) => q.x), x0) + 10;
        if (reach + size.w <= x0 + w + (k < T.length - 1 ? gap - 8 : 0) && size.h < y(b.hi) - y(b.lo)) {
          s.write("finding", lines, reach, mid - size.h / 2, "start");
          const r = all.findIndex((q) => q.rest),
            e = saidOf(g).find((q) => q.part === t.part && q.band === r),
            v2 = r >= 0 ? average(g, t, all[r]!) : null;
          if (e && v2 !== null && t.part === lead(g)) under(s, `Elsewhere ${inWords(g, t.part)} averaged ${say(v2, e.dp, t.unit)}`);
          break;
        }
      }
    }
  });
  // The stretch by name, in the margin beside the numbers of the depth.
  for (const b of B) {
    const Y0 = y(b.lo) - 3,
      Y1 = y(b.hi) + 3;
    s.line("finding", `M${r1(left - 4)} ${r1(Y0)}V${r1(Y1)}`, "gx-span");
  }
  answers(
    s,
    f,
    g,
    marks,
    tips.map((q) => q.k),
  );
  void beside;
}
