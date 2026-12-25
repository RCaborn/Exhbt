import { mostOf } from "./most-of";
import { statement } from "./own-words";
import { alike } from "./alike";
import type { Checked } from "@/components/graphs/draw";
import { stepsOf } from "@/components/graphs/draw/order";
import { conditions } from "@/components/graphs/draw/slice";
import { Graph } from "@/components/graphs/draw/scene";
import { number, plural, unit as withUnit } from "@/components/graphs/draw/text";
import { wholeAgain, wholesOf } from "@/components/graphs/draw/whole";
import { cap, inside, laid, leadOf, list, thingsIn, type Laid, type Spot } from "./laid";
import type { Looked } from "./look5";
import { afterNumber } from "./measure";
import { cellNumber, squash } from "./num";
import { paperOf, type Paper } from "./paper";
import type { Cell, Copied, Plan } from "./plan";
import { plain } from "./plain";
import type { Grid } from "./read";
import type { Material } from "./read-all";
import { PLOT_LIMITS, type Fact, type PlotData, type Recipe } from "./recipe";
import { sayCol, type Col, type Table } from "./table";

/**
 * A whole split into its parts: how each channel's bulletins divide between topics, how the answers to a question
 * spread from "disagree" to "agree". A share says little without the rest of its whole, so where the person's own
 * files hold the rest, all of it is drawn, with the parts the finding is about first and dark.
 */

/** Where in a file the whole behind some copied numbers is. */
export type Whole = {
  table: string;
  /** The column whose values are the wholes ("channel"), or null when the file is one whole. */
  by: string | null;
  /** The column whose values are the parts ("topic"), and the amount that is added up ("seconds"), or null when the rows are counted. */
  part: string;
  amount: string | null;
  /** For each name in `across`, the parts it stands for: "Politics and world" is two of them. For each row, the whole it is. When `turned`, for each row and each name in `across`. */
  parts: string[][];
  wholes: string[];
  /** The rows of the copied table are the parts and the names over it the wholes. */
  turned?: true;
  /** What the copied numbers are of those parts: a share of the whole, what they come to, or how many there are. `times` puts a sum in the copied unit: minutes of a column of seconds. */
  as?: "share" | "sum" | "count";
  times?: number;
};

/** The most wholes drawn, and the most parts one is split into. */
const WHOLES = 12,
  PARTS = 40;
const low1 = (t: string) => squash(t).toLowerCase(),
  TOTAL = /^(?:(?:grand |sub[- ]?)?totals?|all(?: of (?:it|them))?|sum|overall|everyone|everything|altogether)\b/i;
/** Amounts that can be added up. A temperature, a score or a price of one thing can't. */
const ADDS =
    /\b(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|duration|time|length|cost|spen[dt]|spending|amount|total|sales|takings|income|budget|paid|value|kg|grams?|weight|litres?|volume|distance|km|miles|number|count|quantity|people|visitors|pages|words|calories|kcal|kwh|area)\b|[£$€]/i,
  STANDS =
    /\b(?:temp\w*|score|rat(?:e|ing)|speed|pace|average|mean|median|height|age|index|percent\w*|level|depth|ph|year|bpm|grade|mark|order|number of the|no|id)\b|[%°]/i;

/* ---------------- the whole behind the copied numbers, in a long file ---------------- */

type Named = { name: string; levels: string[] };
/** The level a name means: its own, or the only one that is as good as it. */
function levelOf(name: string, levels: readonly string[]): string | null {
  const n = low1(name),
    own = levels.find((l) => low1(l) === n);
  if (own) return own;
  const near = levels
    .map((l) => ({ l, k: alike(l, name) }))
    .filter((q) => q.k >= 0.85)
    .sort((a, b) => b.k - a.k);
  return near.length === 1 || (near.length > 1 && near[0]!.k - near[1]!.k > 0.08) ? near[0]!.l : null;
}
/** The parts a name says: "Politics and world" is Politics and World where both are there, and "Crime and courts" is itself. */
function saysParts(name: string, levels: readonly string[]): string[] | null {
  const bare = squash(
      name
        .replace(/^(?:share|number|count|total|time|amount|percentage|proportion)\s+(?:of|on|for|spent on|given to)\s+/i, "")
        .replace(/\s*(?:,\s*%|\(%\)|together|combined|news|items?)$/i, ""),
    ),
    one = levelOf(name, levels) ?? levelOf(bare, levels);
  if (one) return [one];
  const bits = bare.split(/\s*(?:,|\/|\+|&|\band\b|\bor\b|\bplus\b)\s*/i).filter(Boolean);
  if (bits.length < 2) return null;
  const l = bits.map((b) => levelOf(b, levels));
  return l.every((q) => q !== null) && new Set(l).size === l.length ? (l as string[]) : null;
}
/** Every sum a file gives of its amounts, by whole and by part. */
function gridOf(t: Table, by: Col | null, part: Col, amount: Col | null) {
  const W = by ? by.levels!.length : 1,
    P = part.levels!.length,
    sum = new Float64Array(W * P),
    count = new Float64Array(W * P);
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i]) continue;
    const w = by ? by.lv![i]! : 0,
      p = part.lv![i]!,
      a = amount ? amount.num![i]! : 1;
    if (w < 0 || p < 0 || Number.isNaN(a)) continue;
    if (a < 0) return null;
    sum[w * P + p] += a;
    count[w * P + p]! += 1;
  }
  const all = Array.from({ length: W }, (_, w) => sum.slice(w * P, w * P + P).reduce((n, v) => n + v, 0));
  return { P, sum, count, all };
}
/** Numbers that all stand round 100, as an index does: they add up to nothing. */
const indexed = (g: { P: number; all: number[]; count: Float64Array }, ks: number[]): boolean =>
  ks.length > 1 &&
  ks.every((w) => {
    const n = g.count.slice(w * g.P, w * g.P + g.P).reduce((a, b) => a + b, 0);
    return n > 2 && Math.abs(g.all[w]! / n - 100) < 1;
  });
/** A number comes back when it rounds to what was written. */
const back = (v: number, c: Cell): boolean => Math.abs(v - c.v) <= 0.5 * 10 ** -c.dp + 1e-9 * Math.max(1, Math.abs(v));

/** The whole behind the copied rows, when every number in them is the share, the sum or the count of those parts in a file. Null when no file gives them all back. */
export function wholeOf(p: Copied, material: Material): Whole | null {
  if (["cloud", "dates", "whole"].includes(p.kind)) return null;
  const across = p.across.map((a) => a.name),
    J = Math.max(1, across.length),
    cells = p.rows.map((r) => Array.from({ length: J }, (_, j) => r.cells[j] ?? null)),
    given = cells.flat().filter((c) => c !== null).length;
  if (given < 2 || cells.flat().some((c) => c && (c.v < 0 || c.bound))) return null;
  // Lines over three times or more say how something moved, and a row of wholes says it worse.
  if (p.kind === "lines" && [across, p.rows.map((r) => r.name)].some((l) => l.length > 2 && stepsOf(l))) return null;
  const rows = p.rows.map((r) => r.name),
    pct = afterNumber(p) === "%" || /\bshare|percent|per cent|proportion\b/i.test(p.measure),
    found: { w: Whole; score: number }[] = [],
    told = `${p.title} ; ${p.measure}`;
  for (const t of material.tables) {
    const groups = t.cols.filter((c) => c.levels && c.lv && c.levels.length > 1 && !c.made),
      amounts: (Col | null)[] = [null, ...t.cols.filter((c) => c.num && c.type === "number" && !c.levels && !c.made && !c.errorOf)];
    for (const part of groups) {
      if (part.levels!.length < 3 || part.levels!.length > PARTS) continue;
      for (const by of [...groups.filter((c) => c !== part), null])
        for (const turned of [false, true]) {
          // Which names are the wholes, and which the parts. With one of the two unnamed, the title or the measure says it, or it is the whole file.
          const wn = turned ? across : rows,
            pn = turned ? rows : across;
          let wholes: string[];
          if (by === null) {
            if (wn.length > 1) continue;
            wholes = [wn[0] ?? ""];
          } else {
            if (!wn.length) continue;
            const l = wn.map((n) => levelOf(n, by.levels!));
            if (l.some((q) => q === null) || new Set(l).size < l.length) continue;
            wholes = l as string[];
          }
          if (by === null && !turned && rows.length === 1 && !across.length) continue;
          const named = pn.length ? pn.map((n) => saysParts(n, part.levels!)) : [namedIn(told, part.levels!)],
            ks = by ? wholes.map((w) => by.levels!.indexOf(w)) : [0];
          for (const amount of amounts) {
            const g = gridOf(t, by, part, amount);
            if (!g || g.all.some((v, w) => ks.includes(w) && !v) || (amount && by && indexed(g, ks))) continue;
            const adds = !!amount && ADDS.test(`${amount.name} ${amount.unit ?? ""}`) && !STANDS.test(amount.name);
            for (const as of ["share" as const, ...(amount ? (adds ? ["sum" as const] : []) : ["count" as const])])
              for (const times of as === "sum" ? [1, 1 / 60, 1 / 3600, 1 / 1000] : as === "share" && !pct ? [0.01, 1] : [1]) {
                const val = (w: number, set: number[]) => {
                    const a = set.reduce((n, k) => n + g.sum[ks[w]! * g.P + k]!, 0);
                    return as === "share" ? (100 * a * times) / g.all[ks[w]!]! : a * times;
                  },
                  cell = (w: number, k: number) => (turned ? cells[k]![w] : cells[w]![k]) ?? null,
                  fits = (k: number, set: number[]) =>
                    wholes.every((_, w) => {
                      const c = cell(w, k);
                      return !c || back(val(w, set), c);
                    });
                let sure = true;
                const used: Named[] = [],
                  ok = Array.from({ length: pn.length || 1 }, (_, k) => k).every((k) => {
                    const said = named[k]?.map((l) => part.levels!.indexOf(l));
                    if (said && fits(k, said)) {
                      used.push({ name: pn[k] ?? "", levels: said.map((q) => part.levels![q]!) });
                      return true;
                    }
                    // No level has the name, so the numbers alone would have to say which it is: three of them, and one answer only.
                    const n = wholes.filter((_, w) => cell(w, k)).length;
                    if (said || n < 3) return false;
                    const L = part.levels!.length,
                      sets =
                        L > 24
                          ? Array.from({ length: L }, (_, a) => [a])
                          : [
                              ...Array.from({ length: L }, (_, a) => [a]),
                              ...Array.from({ length: L }, (_, a) => Array.from({ length: L - a - 1 }, (_, b) => [a, a + b + 1])).flat(),
                            ],
                      hits = sets.filter((q) => fits(k, q));
                    if (hits.length !== 1) return false;
                    sure = false;
                    used.push({ name: pn[k] ?? "", levels: hits[0]!.map((q) => part.levels![q]!) });
                    return true;
                  });
                if (
                  !ok ||
                  used.length !== (pn.length || 1) ||
                  given < (sure ? 2 : 3) ||
                  (times !== 1 && given < 3) ||
                  new Set(used.flatMap((u) => u.levels)).size < used.flatMap((u) => u.levels).length
                )
                  continue;
                // Two parts that are each other's rest are one, and it is "shares" that draws it.
                const here = part.levels!.filter((_, k) => ks.some((w) => g.sum[w * g.P + k]! > 0));
                if (here.length < 3) continue;
                found.push({
                  w: {
                    table: t.id,
                    by: by?.name ?? null,
                    part: part.name,
                    amount: amount?.name ?? null,
                    parts: used.map((u) => u.levels),
                    wholes,
                    ...(turned ? { turned: true as const } : {}),
                    as,
                    ...(times !== 1 ? { times } : {}),
                  },
                  score:
                    (sure ? 10 : 0) +
                    (as === "share" ? 3 : as === "count" ? 2 : 1) +
                    (amount && new RegExp(`\\b${amount.name.replace(/[^\w]+/g, ".")}\\b`, "i").test(told) ? 1 : 0) +
                    (by ? 1 : 0) +
                    /* Counts and sums can be read both ways: the names that are only some of theirs are the parts, since it is their rest that is missing. */ (used.flatMap(
                      (u) => u.levels,
                    ).length < here.length
                      ? 0.5
                      : 0) +
                    (turned ? 0 : 0.1),
                });
              }
          }
        }
    }
  }
  if (!found.length) return null;
  found.sort((a, b) => b.score - a.score);
  const [a, b] = found;
  // Two columns that give the numbers back alike leave it open which was meant, unless they say the same of every part.
  if (
    b &&
    b.score === a!.score &&
    (b.w.part !== a!.w.part || b.w.by !== a!.w.by || b.w.table !== a!.w.table) &&
    JSON.stringify([b.w.parts, b.w.wholes]) !== JSON.stringify([a!.w.parts, a!.w.wholes])
  )
    return null;
  return a!.w;
}
/** The parts a title or a measure names, where the copied table has no column for them. */
function namedIn(text: string, levels: readonly string[]): string[] | null {
  const l = levels.filter((n) => new RegExp(`(?<![A-Za-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i").test(text));
  return l.length && l.length < levels.length ? l : null;
}

/* ---------------- the words, checked on a plain table of the same numbers ---------------- */

type Shown = { recipe: Recipe; data: PlotData };
/** What a spoken number is on the drawn table: some parts of a whole. */
type Means = { whole: string | null; parts: string[] | null; as: "value" | "share" | "sum" | "count"; times?: number };
type View = { p: Copied; means: (s: Spot) => Means | null };
/**
 * The title, the note and the line on the test are held to the numbers on a plain table, the one that keeps most of them, and
 * each number in them is then tied to the parts it is made of.
 */
function worded(base: Shown, views: View[], paper: Paper | undefined, title: string, look?: Looked | null): Checked {
  const r = base.recipe,
    by = r.by,
    x = r.x!,
    m = r.y[0],
    levels = base.data.cols.find((c) => c.name === x)?.levels ?? [],
    lead = [...(r.lead ?? [])].map(low1).sort().join("|");
  // "The market sold the most rye", held to that one place of the whole table before any part of it is read alone.
  const tops = views.map((v) => mostOf(v.p)),
    wrong = tops.includes(false) && !tops.includes(true);
  const read = views
      .map((v) => {
        const c = plain(wrong ? { ...v.p, title: "" } : v.p, paper, look),
          g = laid(v.p),
          names = c.data!.cols.map((q) => q.name);
        return { v, c, g, names, kept: c.recipe.origin !== "code", lost: c.recipe.misses.length };
      })
      .sort((a, b) => Number(b.kept) - Number(a.kept) || a.lost - b.lost),
    best = read[0]!;
  const where = (q: Means): string => {
    const w = by && q.whole !== null ? `${by} = ${q.whole}` : "",
      all = q.parts && [...q.parts].map(low1).sort().join("|") === lead && q.as !== "value",
      p =
        !q.parts || all
          ? ""
          : q.parts.length === 1
            ? `${x} = ${q.parts[0]}`
            : levels
                .filter((l) => !q.parts!.includes(l))
                .map((l) => `${x} != ${l}`)
                .join(" and ");
    return [w, p].filter(Boolean).join(" and ");
  };
  const spots = best.v.p.rows.flatMap((row, i) => [-1, ...row.cells.map((_, j) => j)].map((j) => ({ i, j }))),
    facts = best.c.recipe.facts.map((f): Fact => {
      if (f.parts || !["value", "share", "sum", "count"].includes(f.kind)) return f;
      const s = spots.find(
          (q) =>
            (f.where === best.g.where(q) || f.where === best.g.where(q, true)) &&
            (f.kind === "share" ? q.j === -1 : q.j >= 0 && f.cols[0] === best.g.col(q.j)),
        ),
        to = s ? best.v.means(s) : null;
      if (!to) return f;
      const at = where(to),
        fact: Fact = { ...f, kind: to.as, cols: [m ?? x, ...(by ? [by] : [])], where: at, ...(to.times ? { step: to.times } : {}) };
      const now = to.as === "value" ? null : wholeAgain(new Graph(r, base.data), at, to.as);
      return now ? { ...fact, value: now.value * (to.times ?? 1), ...(to.as === "share" ? { of: now.of } : {}) } : fact;
    });
  const c = best.c.recipe,
    // What the parts show, said in a sentence; the caption is only for parts nothing can be said of.
    own = !best.kept && !statement(best.v.p) ? ownTitle(r) : c.title,
    out: Recipe = {
      ...r,
      title: own,
      facts,
      stated: c.stated,
      misses: c.misses,
      origin: c.origin,
      ...(c.mark ? { mark: c.mark } : {}),
      ...(c.note ? { note: c.note } : {}),
      ...(c.gap ? { gap: c.gap } : {}),
      ...(c.tested ? { tested: c.tested } : {}),
      ...(c.notes || r.notes ? { notes: [...new Set([...(r.notes ?? []), ...(c.notes ?? [])])] } : {}),
    };
  if (!out.facts.some((f) => f.id === out.mark)) delete out.mark;
  void title;
  return { recipe: out, data: base.data };
}
/** "Answers by what people said", when the title can't stand. */
const ownTitle = (r: Recipe): string => {
  const m = (r.names.scale ?? r.names[r.y[0] ?? ""] ?? "").replace(/,(?!\d).*$/, "").trim(),
    part = (r.names[r.x!] ?? "").toLowerCase();
  return cap(!m ? `${part} by share` : /^part$|^$/.test(part) || /\bby\b/.test(m) ? m : `${m}, by ${part}`);
};
const kindFor = (n: number): Copied["kind"] => (n < 2 ? "dots" : n === 2 ? "pairs" : "lines");
const sumCell = (l: (Cell | null)[]): Cell | null => {
  const some = l.filter((c): c is Cell => !!c);
  if (!some.length) return null;
  if (some.length === 1) return some[0]!;
  const dp = Math.max(...some.map((c) => c.dp)),
    v = Math.round(some.reduce((n, c) => n + c.v, 0) * 10 ** dp) / 10 ** dp,
    t = some[0]!.text,
    text = t.replace(/[-\u2212]?\d[\d.,]*/, number(v, dp));
  return { v, dp, text };
};

/** A whole out of typed cells, with its words: what `plain` draws for `kind: "whole"`. */
export function plainWhole(p: Copied, paper?: Paper, look?: Looked | null): Checked {
  const g: Laid = laid(p),
    names = p.across.map((a) => a.name),
    lead = leadOf(p),
    at = lead.map((n) => names.indexOf(n)),
    wholes = p.rows.map((r) => r.name),
    kin = { ...p, limit: undefined, average: undefined, others: undefined, skipped: undefined, lead: undefined } as Copied,
    of1 = (i: number, parts: string[] | null, as: Means["as"]): Means => ({ whole: wholes[i]!, parts, as }),
    together = list(at.map((j) => names[j]!));
  const sums = p.rows.map((r) => sumCell(at.map((j) => r.cells[j] ?? null))),
    all = p.rows.map((r) => sumCell(r.cells)),
    strong = p.strong.filter((n) => wholes.includes(n)),
    W = wholes.length,
    note = p.note ? { text: p.note.text, on: p.note.on, ...(p.note.at ? { at: p.note.at } : {}) } : undefined;
  const turned: View = {
    p: {
      ...kin,
      kind: kindFor(W),
      across: W < 2 ? [] : wholes.map((name) => ({ name })),
      acrossName: p.rowIs,
      rows: names.map((name, j) => ({ name, cells: p.rows.map((r) => r.cells[j] ?? null) })),
      rowIs: (p.acrossName || "part").toLowerCase(),
      rowsAre: plural((p.acrossName || "part").toLowerCase(), 2),
      strong: lead,
      ...(note ? { note } : {}),
    },
    means: ({ i, j }) => (j < 0 ? null : of1(j, [names[i]!], "value")),
  };
  const straight: View = {
    p: {
      ...kin,
      kind: kindFor(at.length),
      across: at.length < 2 ? [] : at.map((j) => ({ name: names[j]! })),
      measure: at.length < 2 && !p.measure.toLowerCase().includes(together.toLowerCase()) ? `${p.measure}, ${inside(together)}` : p.measure,
      rows: p.rows.map((r) => ({ name: r.name, cells: at.map((j) => r.cells[j] ?? null) })),
      strong,
    },
    means: ({ i, j }) => (j < 0 ? null : of1(i, [names[at[j]!]!], "value")),
  };
  const summed: View = {
    p: {
      ...kin,
      kind: "dots",
      across: [],
      measure: `${p.measure}, ${inside(together)}`,
      rows: wholes.map((name, i) => ({ name, cells: [sums[i]!] })),
      strong,
    },
    means: ({ i, j }) => (j < 0 ? null : of1(i, lead, "sum")),
  };
  const shares: View = {
    p: {
      ...kin,
      unit: undefined,
      tail: undefined,
      kind: "shares",
      across: [{ name: cap(together) }, { name: "All" }],
      rows: wholes.map((name, i) => ({ name, cells: [sums[i]!, all[i]!] })),
      strong,
    } as Copied,
    means: ({ i, j }) => (j === 0 ? of1(i, lead, "sum") : j < 0 ? of1(i, lead, "share") : null),
  };
  return worded(
    { recipe: { ...g.recipe, ...(strong.length ? { strongs: strong } : {}) }, data: g.data },
    [turned, straight, ...(at.length > 1 ? [summed] : []), ...(afterNumber(p) === "%" || sums.some((c) => !c) ? [] : [shares])],
    paper,
    p.title,
    look,
  );
}

/* ---------------- out of a file, an item a row ---------------- */

const GENERIC = /^(?:item|row|record|entry|line|event)s?$/i;
/** What one row is: "bulletin item" from a file called bulletin_items, where "item" alone says little. */
function rowWord(t: Table): [string, string] | null {
  const own = t.rowName.toLowerCase();
  if (!own || /^rows?$/.test(own)) {
    const f = /([a-z]+)[\s_-]?(?:log|list|data|raw)?\.[a-z]+$/i.exec(t.from.file)?.[1]?.toLowerCase();
    return f && /[a-z]{3,}s$/.test(f) && !/ss$|^(?:results|stats|totals|figures|notes|details|raws)$/.test(f) ? thingsIn(f) : null;
  }
  const f = GENERIC.test(own)
      ? new RegExp(`(?:^|[\\s_-])([a-z]{3,})[\\s_-]${own}s?\\b`, "i")
          .exec(t.from.file.replace(/\.[a-z]+$/i, "").replace(/_/g, " "))?.[1]
          ?.toLowerCase()
      : undefined,
    one = f && !/^(?:all|raw|the|my|our|data|new|old|final|clean\w*)$/.test(f) ? `${f} ${own}` : own;
  return [one, plural(one, 2)];
}
function drawnFile(
  t: Table,
  w: Pick<Whole, "by" | "part" | "amount">,
  wholes: string[] | null,
  o: { lead: string[]; leadName?: string; measure: string; strong: string[]; partName?: string },
): Shown | null {
  const by = w.by ? t.cols.find((c) => c.name === w.by) : null,
    part = t.cols.find((c) => c.name === w.part),
    amount = w.amount ? t.cols.find((c) => c.name === w.amount) : null;
  if (!part?.levels || !part.lv || (w.by && !by?.levels) || (w.amount && !amount?.num)) return null;
  const want = by ? by.levels!.filter((l) => !TOTAL.test(l) && (!wholes || by.levels!.length <= WHOLES || wholes.includes(l))) : [],
    is: number[] = [];
  if ((by && (!want.length || want.length > WHOLES)) || part.levels.length > PARTS) return null;
  let blank = 0,
    none = 0;
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i]) continue;
    const k = by ? want.indexOf(by.levels![by.lv![i]!] ?? "") : 0,
      a = amount ? amount.num![i]! : 1;
    if (k < 0) continue;
    if (part.lv[i]! < 0) {
      none++;
      continue;
    }
    if (Number.isNaN(a)) {
      blank++;
      continue;
    }
    if (a < 0) return null;
    if (a > 0) is.push(i);
  }
  if (!is.length) return null;
  const here = [...new Set(is.map((i) => part.lv![i]!))].sort((a, b) => a - b),
    dp = Math.min(6, amount?.dp ?? 0),
    one = rowWord(t),
    X = sayCol(t, part.name),
    B = by ? sayCol(t, by.name) : "",
    A = amount ? sayCol(t, amount.name) : "",
    safe = (n: string, ...held: string[]) => (/^(?:row|rows|scale|lead)$/i.test(n) || held.includes(n) ? `${cap(n)} (2)` : n),
    bn = by ? safe(by.name) : "",
    xn = safe(part.name, bn),
    an = amount ? safe(amount.name, bn, xn) : "";
  if (here.length < 3 || part.levels.some((l) => conditions(`${xn} = ${l}`, [bn, xn, an])?.length !== 1)) return null;
  // So many rows that no mark could be one of them: each part is one row with what it comes to.
  let rows = is.map((i) => ({ w: by ? want.indexOf(by.levels![by.lv![i]!]!) : 0, p: here.indexOf(part.lv![i]!), a: amount ? amount.num![i]! : 1 }));
  const packed = rows.length > PLOT_LIMITS.rowsPhone;
  if (packed) {
    const m = new Map<string, (typeof rows)[number]>();
    for (const r of rows) {
      const k = `${r.w}|${r.p}`,
        had = m.get(k);
      if (had) had.a += r.a;
      else m.set(k, { ...r });
    }
    rows = [...m.values()];
  }
  const col = (name: string, levels: string[], v: number[]): PlotData["cols"][number] => ({ name, type: "group", levels, v }),
    cols = [
      ...(by
        ? [
            col(
              bn,
              want,
              rows.map((r) => r.w),
            ),
          ]
        : []),
      col(
        xn,
        here.map((k) => part.levels![k]!),
        rows.map((r) => r.p),
      ),
      ...(amount || packed
        ? [
            {
              name: an || "Number",
              type: "number" as const,
              dp,
              ...(amount?.unit ? { unit: amount.unit } : {}),
              v: rows.map((r) => Math.round(r.a * 10 ** dp)),
            },
          ]
        : []),
    ],
    notes = [
      ...(blank
        ? [
            `${blank === 1 ? `One ${one?.[0] ?? "row"} has` : `${number(blank)} ${one?.[1] ?? "rows"} have`} no ${A.toLowerCase()}, so ${blank === 1 ? "it isn't" : "they aren't"} drawn.`,
          ]
        : []),
      ...(none
        ? [
            `${none === 1 ? `One ${one?.[0] ?? "row"} has` : `${number(none)} ${one?.[1] ?? "rows"} have`} no ${X.toLowerCase()}, so ${none === 1 ? "it isn't" : "they aren't"} drawn.`,
          ]
        : []),
    ];
  const lead = o.lead.filter((l) => here.some((k) => part.levels![k] === l));
  if (!lead.length) return null;
  return {
    recipe: {
      v: 1,
      form: "whole",
      table: t.id,
      title: "",
      x: xn,
      y: amount || packed ? [an || "Number"] : [],
      ...(by ? { by: bn } : {}),
      lead: lead.slice(0, 8),
      minis: [],
      facts: [],
      stated: [],
      from: t.from,
      origin: "ai",
      misses: [],
      ...(notes.length ? { notes } : {}),
      ...(o.strong.length ? { strongs: o.strong.filter((n) => want.includes(n)) } : {}),
      names: {
        ...(by ? { [bn]: cap(B) } : {}),
        [xn]: cap(o.partName || X),
        ...(amount || packed ? { [an || "Number"]: cap(A || one?.[1] || "Number") } : {}),
        scale: o.measure || cap(A || ""),
        row: one?.[0] ?? "",
        rows: one?.[1] ?? "",
        ...(o.leadName ? { lead: o.leadName } : {}),
      },
    } as Recipe,
    data: { rows: rows.length, cols },
  };
}
const paperFor = (m: Material): Paper | undefined => {
  try {
    return paperOf(m).paper;
  } catch {
    return undefined;
  }
};
/** The copied rows as the whole they belong to, out of a file: every item of it when the file has them. Null when it can't be drawn. */
export function asWhole(p: Copied, w: Whole, material: Material): Checked | null {
  const t = material.tables.find((q) => q.id === w.table);
  if (!t) return null;
  const names = w.turned ? p.rows.map((r) => r.name) : p.across.map((a) => a.name),
    as = w.as ?? "share";
  // Of the parts that were copied, the finding is about those the answer picked or the title names, and else about the first.
  const given = names.flatMap((n, k) => ((w.turned ? p.strong : (p.lead ?? [])).includes(n) ? [k] : [])),
    told = names.flatMap((n, k) => (says(p.title, n, names) ? [k] : [])),
    pick = told.length && told.length < names.length ? told : given.length ? given : [0],
    lead = [...new Set(pick.flatMap((k) => w.parts[k] ?? []))],
    strong = (w.turned ? p.across.map((a, k) => ({ n: a.name, k })) : p.rows.map((r, k) => ({ n: r.name, k })))
      .filter((q) =>
        w.turned
          ? says(
              p.title,
              q.n,
              p.across.map((a) => a.name),
            )
          : p.strong.includes(q.n),
      )
      .map((q) => w.wholes[q.k]!);
  const text = material.wrote ?? material.text,
    lump = pick.map((k) => names[k] ?? "").filter(Boolean),
    measure = p.measure.replace(/,\s*(?:%|per ?cent|percent)$/i, ""),
    base = drawnFile(t, w, w.wholes, {
      lead,
      measure,
      strong,
      ...(pick.some((k) => (w.parts[k]?.length ?? 0) > 1) && lump.length
        ? { leadName: list(lump.map((n) => lowered(n, text, w.parts.flat()))) }
        : {}),
    });
  if (!base) return null;
  const drawn = wholesOf(new Graph(base.recipe, base.data)).lines;
  if (!drawn.length || drawn.every((l) => l.parts.length < 2)) return null;
  const kept: Copied = { ...p, kind: p.kind === "sides" ? "pairs" : p.kind };
  return worded(
    base,
    [
      {
        p: kept,
        means: ({ i, j }) => {
          const k = j < 0 ? 0 : j,
            parts = w.turned ? w.parts[i] : (w.parts[k] ?? w.parts[0]);
          return parts ? { whole: w.by ? (w.wholes[w.turned ? k : i] ?? null) : null, parts, as, ...(w.times ? { times: w.times } : {}) } : null;
        },
      },
    ],
    paperFor(material),
    p.title,
  );
}
/** Whether the title names this one of them: by all of its long words, or by one that none of the others has. */
function says(title: string, name: string, all: readonly string[]): boolean {
  const words = (t: string) =>
      t
        .toLowerCase()
        .match(/[a-z\d]{3,}/g)
        ?.filter((w) => !/^(?:and|the|for|with|not|from)$/.test(w)) ?? [],
    t = new Set(words(title).map((w) => w.replace(/s$/, ""))),
    mine = words(name).map((w) => w.replace(/s$/, "")),
    rest = new Set(
      all
        .filter((n) => n !== name)
        .flatMap(words)
        .map((w) => w.replace(/s$/, "")),
    );
  return mine.length > 0 && (mine.every((w) => t.has(w)) || mine.some((w) => !rest.has(w) && w.length > 3 && t.has(w)));
}
/** A name in the middle of a line: small letters, unless the write-up always has it with a capital. */
const lowered = (n: string, text: string, levels: readonly string[]): string => {
  const l = n.charAt(0).toLowerCase() + n.slice(1),
    w = /^[A-Z][a-z]+/.exec(n)?.[0];
  if (!w) return n;
  return new RegExp(`(?<![A-Za-z])${w.toLowerCase()}(?![A-Za-z])`).test(text) ||
    (!new RegExp(`[a-z,;] ${w}(?![A-Za-z])`).test(text) && levels.length > 0)
    ? l
    : n;
};

/** The view of a long file the answer named: form "whole", x the column of parts, y the column that is added up or nothing, by the wholes. */
export function wholeFile(
  file: Plan["file"],
  words: { title: string; note?: string; tested?: string; strong: string[] },
  material: Material,
): Checked | null {
  if (!file || String(file.form) !== "whole") return null;
  const col = (t: Table, n?: string) =>
      n ? t.cols.find((c) => low1(c.name) === low1(n) || low1(c.short) === low1(n) || (!!c.say && low1(c.say) === low1(n))) : undefined,
    t = material.tables.find((q) => q.id === file.table) ?? material.tables.find((q) => !!col(q, file.x));
  if (!t) return null;
  const part = col(t, file.x),
    y = file.y?.[0],
    amount = col(t, y),
    by = col(t, file.by);
  if (
    !part?.levels ||
    part.levels.length < 3 ||
    (y && (!amount?.num || (STANDS.test(amount.name) && !ADDS.test(amount.name)))) ||
    (file.by && !by?.levels)
  )
    return null;
  const named = part.levels.filter((l) => words.strong.some((n) => low1(n) === low1(l))),
    told = part.levels.filter((l) => says(words.title, l, part.levels!)),
    g = gridOf(t, by ?? null, part, amount ?? null);
  if (!g) return null;
  const total = (k: number) => g.all.reduce((n, v, w) => n + (v ? g.sum[w * g.P + k]! / v : 0), 0),
    top = part.levels.map((_, k) => k).sort((a, b) => total(b) - total(a))[0]!,
    lead = named.length && named.length < part.levels.length ? named : told.length && told.length < part.levels.length ? told : [part.levels[top]!];
  const A = amount ? sayCol(t, amount.name) : "",
    thing = rowWord(t),
    measure = `Share of ${amount ? (/^(?:sec(?:ond)?s?|min(?:ute)?s?|h(?:ou)?rs?|duration)\b/i.test(A) ? "time" : A.toLowerCase()) : (thing?.[1] ?? "them")}`,
    strong = by ? by.levels!.filter((l) => words.strong.some((n) => low1(n) === low1(l))) : [],
    base = drawnFile(t, { by: by?.name ?? null, part: part.name, amount: amount?.name ?? null }, null, { lead, measure, strong });
  if (!base) return null;
  // The words are held to the shares, and to what the parts come to, whichever they give.
  const wholes = by ? base.data.cols[0]!.levels! : [""],
    ks = by ? wholes.map((l) => by.levels!.indexOf(l)) : [0],
    levels = base.data.cols[by ? 1 : 0]!.levels!,
    cellsAs = (as: "share" | "sum" | "count", dp: number): Copied["rows"] =>
      levels.map((name) => ({
        name,
        cells: ks.map((w): Cell | null => {
          const k = part.levels!.indexOf(name),
            a = g.sum[w * g.P + k]!,
            v = Number((as === "share" ? (100 * a) / g.all[w]! : a).toFixed(dp));
          return { v, dp, text: as === "share" ? `${v}%` : withUnit(number(v, dp), amount?.unit) };
        }),
      }));
  const X = sayCol(t, part.name).toLowerCase(),
    view = (as: "share" | "sum" | "count", dp: number): View => ({
      p: {
        kind: kindFor(wholes.length),
        measure: as === "share" ? measure : A || cap(thing?.[1] ?? "Number"),
        ...(as === "share" ? { unit: "%" } : amount?.unit ? { unit: amount.unit } : {}),
        across: wholes.length < 2 ? [] : wholes.map((name) => ({ name })),
        acrossName: by ? sayCol(t, by.name) : "",
        rows: cellsAs(as, dp),
        rowIs: X,
        rowsAre: plural(X, 2),
        strong: lead,
        title: words.title,
        ...(words.note ? { note: { text: words.note, on: "" } } : {}),
        ...(words.tested ? { tested: words.tested } : {}),
        from: t.from,
        leftOut: [],
      },
      means: ({ i, j }) => ({ whole: by ? wholes[Math.max(0, j)]! : null, parts: [levels[i]!], as }),
    });
  const together: View = {
    p: {
      ...view("share", 0).p,
      kind: "dots",
      across: [],
      measure: `${measure}, ${list(lead)}`,
      rows: wholes.map((name, w) => ({
        name: name || "All",
        cells: [
          (() => {
            const v = Math.round((100 * lead.reduce((n, l) => n + g.sum[ks[w]! * g.P + part.levels!.indexOf(l)]!, 0)) / g.all[ks[w]!]!);
            return { v, dp: 0, text: `${v}%` };
          })(),
        ],
      })),
      rowIs: by ? sayCol(t, by.name).toLowerCase() : "",
      rowsAre: "",
      strong,
    },
    means: ({ i }) => ({ whole: by ? wholes[i]! : null, parts: lead, as: "share" }),
  };
  return worded(
    base,
    [view("share", 0), view("share", 1), ...(lead.length > 1 ? [together] : []), view(amount ? "sum" : "count", amount?.dp ?? 0)],
    paperFor(material),
    words.title,
  );
}

/* ---------------- out of the small table the rows were copied from ---------------- */

const same = (a: string, b: string): boolean =>
  low1(a)
    .replace(/[*\u2020]+$/, "")
    .trim() ===
  low1(b)
    .replace(/[*\u2020]+$/, "")
    .trim();
/** The copied rows filled up from the very table they were copied from, when its other columns (or rows) are the rest of the same whole. The parts that were copied become `lead`. Null when they aren't. */
export function wholeIn(p0: Copied, material: Material): Copied | null {
  if (["cloud", "dates", "whole"].includes(p0.kind) || !p0.rows.length) return null;
  const out = p0.kind === "shares" && p0.across.length === 2,
    p: Copied = out ? { ...p0, across: p0.across.slice(0, 1), rows: p0.rows.map((r) => ({ ...r, cells: r.cells.slice(0, 1) })) } : p0;
  if (p.rows.some((r) => r.cells.some((c) => c && (c.v < 0 || c.bound)))) return null;
  for (const g of material.grids ?? []) {
    const w = filled(p, g, material, p0.kind === "shares");
    if (w) return w;
  }
  return null;
}
function filled(p: Copied, g: Grid, material: Material, rate: boolean): Copied | null {
  const cells = g.cells,
    wide = Math.max(0, ...cells.map((r) => r.length)),
    num = (r: number, c: number): Cell | null => {
      const t = squash(cells[r]?.[c] ?? "");
      if (!/^[£$€<>~]?\s*\d/.test(t)) return null;
      const n = cellNumber(t, g.comma);
      return n ? { v: n.v, dp: n.dp, text: t } : null;
    };
  // Each copied row where its name stands, and each copied column where all of its numbers do.
  const nameCol = Array.from({ length: Math.min(3, wide) }, (_, c) => c).find((c) =>
    p.rows.every((r) => cells.some((q) => same(q[c] ?? "", r.name))),
  );
  if (nameCol === undefined) return null;
  const J = Math.max(1, p.across.length);
  for (const start of cells.flatMap((q, i) => (same(q[nameCol] ?? "", p.rows[0]!.name) ? [i] : []))) {
    const at = p.rows.map((r) => {
      const k = cells.findIndex((q, i) => i >= Math.max(0, start - 60) && i < start + 60 && same(q[nameCol] ?? "", r.name));
      return k;
    });
    if (at.includes(-1)) continue;
    at[0] = start;
    const head = (() => {
      for (let r = Math.min(...at) - 1; r >= 0; r--) {
        const l = cells[r]!;
        if (l.filter((t, c) => c !== nameCol && t.trim() && !num(r, c)).length >= Math.max(1, J)) return r;
      }
      return -1;
    })();
    if (head < 0) continue;
    const title = (c: number) => squash(cells[head]![c] ?? "");
    const cols = Array.from({ length: J }, (_, j) => {
      const fits = Array.from({ length: wide }, (_, c) => c).filter(
        (c) =>
          c !== nameCol &&
          p.rows.every((r, i) => {
            const a = r.cells[j] ?? null,
              b = num(at[i]!, c);
            return a ? !!b && Math.abs(b.v - a.v) < 1e-9 * Math.max(1, Math.abs(a.v)) : true;
          }) &&
          p.rows.some((r) => r.cells[j]),
      );
      return (
        fits.find((c) => p.across[j] && same(title(c), p.across[j]!.name)) ??
        (fits.length === 1 ? fits[0]! : (fits.find((c) => p.across[j] && alike(title(c), p.across[j]!.name) > 0.8) ?? -1))
      );
    });
    if (cols.includes(-1) || new Set(cols).size < cols.length) continue;
    const body: number[] = [];
    for (let r = head + 1; r < cells.length; r++) {
      const l = cells[r]!;
      if (cols.every((c) => !num(r, c)) || !squash(l[nameCol] ?? "")) {
        if (r > Math.max(...at)) break;
        continue;
      }
      body.push(r);
    }
    if (at.some((r) => !body.includes(r))) continue;
    const pct = afterNumber(p) === "%" || cols.some((c) => /%|per ?cent/i.test(`${title(c)} ${cells[at[0]!]![c] ?? ""}`)),
      near100 = (v: number, l: (Cell | null)[]) =>
        Math.abs(v - 100) <= Math.max(0.05, l.filter(Boolean).length * 0.5 * 10 ** -Math.max(0, ...l.map((c) => c?.dp ?? 0))) + 1e-9,
      sum = (l: (Cell | null)[]) => l.reduce((n, c) => n + (c?.v ?? 0), 0),
      close = (a: number, b: number, l: (Cell | null)[]) =>
        Math.abs(a - b) <=
        l.length * 0.5 * 10 ** -Math.max(0, ...l.map((c) => c?.dp ?? 0)) * (l.some((c) => (c?.dp ?? 0) > 0) ? 1 : 0) + 1e-6 * Math.max(1, b);
    const base = { ...p, kind: "whole" as const, average: undefined, others: undefined, skipped: undefined, limit: undefined } as Copied,
      left = (names: string[]) => p.leftOut.filter((t) => !names.some((n) => t.includes(n)));
    // The rest of each row's whole stands in the row's other columns.
    const other = Array.from({ length: wide }, (_, c) => c).filter(
        (c) =>
          c !== nameCol &&
          !cols.includes(c) &&
          at.every((r) => num(r, c) || /^[-\u2013\u2014]?$/.test(squash(cells[r]![c] ?? ""))) &&
          at.some((r) => num(r, c)),
      ),
      hundred = (c: number) => /%|per ?cent/i.test(`${title(c)} ${cells[at[0]!]![c] ?? ""}`),
      kin = other.filter((c) => (pct ? hundred(c) || !cols.some(hundred) : !hundred(c)));
    const totals = kin.filter((c) => TOTAL.test(title(c)) || /^n$|\btotal$/i.test(title(c))),
      rest = kin.filter((c) => !totals.includes(c)),
      row = (r: number) => [...cols, ...rest].map((c) => num(r, c)),
      said = totals.find((c) =>
        at.every((r) => {
          const t = num(r, c);
          return !!t && close(sum(row(r)), t.v, row(r));
        }),
      );
    if (
      rest.length &&
      rest.length + cols.length > 2 &&
      rest.length + cols.length <= PARTS &&
      at.length <= WHOLES &&
      (pct ? at.every((r) => near100(sum(row(r)), row(r))) : said !== undefined)
    ) {
      const use = [...cols, ...rest].sort((a, b) => a - b),
        named = (c: number) =>
          (cols.includes(c) && p.across[cols.indexOf(c)]?.name) ||
          title(c)
            .replace(/\s*(?:\((?:%|[£$€]|n)\)|,\s*%|%)$/, "")
            .trim(),
        names = use.map(named),
        mine = p.across.length ? p.across.map((a) => a.name) : cols.map(named);
      if (names.every(Boolean) && new Set(names.map(low1)).size === names.length)
        return {
          ...base,
          lead: leads(p, mine, names),
          across: names.map((name) => ({ name })),
          acrossName: /^(?:part|share|value|.*\d)?$/i.test(p.acrossName ?? "") ? "" : p.acrossName!,
          rows: p.rows.map((r, i) => ({
            name: r.name,
            cells: use.map((c) => (cols.includes(c) ? (r.cells[cols.indexOf(c)] ?? null) : num(at[i]!, c))),
          })),
          leftOut: left(names),
        };
    }
    // The rest of each column's whole stands in the column's other rows. Rows that are each a count out of its own total are no parts of one another.
    if (rate) continue;
    const total = body.filter((r) => TOTAL.test(squash(cells[r]![nameCol] ?? ""))),
      parts = body.filter((r) => !total.includes(r)),
      col = (c: number) => parts.map((r) => num(r, c)),
      text = `${material.wrote ?? material.text}`.replace(/(\d),(?=\d{3}\b)/g, "$1"),
      whole = (c: number) => col(c).every((q) => !q || q.v % 1 === 0),
      sums = cols.map((c) => sum(col(c)));
    const adds = pct
      ? cols.every((c) => near100(sum(col(c)), col(c)))
      : total.some((r) =>
          cols.every((c) => {
            const t = num(r, c);
            return !!t && close(sum(col(c)), t.v, col(c));
          }),
        ) ||
        (!STANDS.test(p.measure) &&
          cols.every(whole) &&
          ((cols.length > 1 && new Set(sums).size === 1 && sums[0]! >= 10) ||
            sums.every((v) => v >= 20 && new RegExp(`(?<![\\d.])${v}(?![\\d]|\\.\\d)`).test(text))));
    if (adds && parts.length > 2 && parts.length <= PARTS && cols.length <= WHOLES) {
      const names = parts.map((r) => {
          const k = at.indexOf(r);
          return k >= 0 ? p.rows[k]!.name : squash(cells[r]![nameCol] ?? "");
        }),
        wholes = p.across.length ? p.across.map((a) => a.name) : [""],
        mine = p.rows.map((r) => r.name);
      if (new Set(names.map(low1)).size < names.length) return null;
      const one = wholes.length === 1 && !wholes[0];
      return {
        ...base,
        lead: leads(p, mine.length === names.length ? [] : mine, names),
        across: names.map((name) => ({ name })),
        acrossName: cap(p.rowIs || title(nameCol) || ""),
        rows: wholes.map((name, j) => ({
          name: one ? "All of it" : name,
          cells: parts.map((r) => {
            const k = at.indexOf(r);
            return k >= 0 ? (p.rows[k]!.cells[j] ?? null) : num(r, cols[j]!);
          }),
        })),
        rowIs: one ? "" : low1(p.acrossName ?? ""),
        rowsAre: one ? "" : plural(low1(p.acrossName ?? ""), 2),
        strong: wholes.filter((n) => n && says(p.title, n, wholes) && wholes.length > 2),
        leftOut: left(names),
      };
    }
  }
  return null;
}
/** The copied rows turned so that the parts run along: each row a whole. */
const across1 = (p: Copied, all: string[]): Copied["rows"] =>
  p.rows.length === all.length && p.rows.every((r) => all.includes(r.name))
    ? (p.across.length ? p.across : [{ name: "" }]).map((a, j) => ({
        name: a.name,
        cells: all.map((n) => p.rows.find((r) => r.name === n)?.cells[j] ?? null),
      }))
    : p.rows;
/** Of the parts that were copied, those the answer picked or the title names where it names only some. Where all of them were copied, the same out of them all, and else the largest. */
function leads(p: Copied, copied: string[], all: string[]): string[] {
  const from = copied.length && copied.length < all.length ? copied : all,
    told = from.filter((n) => says(p.title, n, from)),
    picked = from.filter((n) => p.strong.includes(n)),
    l =
      picked.length && picked.length < all.length
        ? picked
        : told.length && told.length < all.length
          ? told
          : from.length < all.length
            ? from
            : leadOf({ ...p, lead: undefined, strong: [], across: all.map((name) => ({ name })), rows: across1(p, all) });
  return l.slice(0, 8);
}
