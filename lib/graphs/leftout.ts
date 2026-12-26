import { Names, sameWord, speaksOf, wordsOf, type Word } from "./alike";
import { squash } from "./num";
import type { Paper } from "./paper";
import type { Grid } from "./read";
import { isSum, type Spot } from "./stands";
import type { Trace, Tracer } from "./traced";
import { whenOf } from "./when";

/**
 * All of it: the copied rows held against the table they came from. What was compared there and wasn't copied is
 * named, and so is a name that isn't the one beside its numbers.
 */
type Used = { i: number; j: number; p: Spot };
/** One table the numbers came from, and which way its things and its points run: down the side or along the top. */
export type Table = { g: number; used: Used[]; things: "down" | "along" | null; points: "down" | "along" | null };
const pairsOf = (l: Used[], same: (a: Used, b: Used) => boolean): "down" | "along" | null => {
  let down = 0,
    along = 0;
  for (let x = 0; x < l.length; x++)
    for (let y = x + 1; y < l.length; y++) {
      const a = l[x]!,
        b = l[y]!;
      if (!same(a, b)) continue;
      if (a.p.c === b.p.c && a.p.r !== b.p.r) down++;
      else if (a.p.r === b.p.r && a.p.c !== b.p.c) along++;
    }
  return down === 0 && along === 0 ? null : down >= along ? "down" : "along";
};

/** A file of single readings, ten of them called "before", holds an average by chance: the numbers didn't come from there. */
const readings = (T: Tracer, used: Used[]): boolean => used.filter((u) => T.repeats(u.p, u.i, u.j)).length > used.length / 2;
/** The tables the numbers came from, the one with most of them first. A second is read only for what the first doesn't hold. */
export function tablesOf(T: Tracer): Table[] {
  const all = T.found.flatMap((r, i) => r.map((_, j) => ({ i, j }))).filter(({ i, j }) => T.found[i]![j]!.length > 0),
    out: Table[] = [];
  let rest = all;
  while (out.length < 3 && rest.length >= Math.max(2, all.length * 0.3)) {
    const by = T.sheets
      .map((_, g) => ({
        g,
        used: rest.flatMap(({ i, j }) => {
          const h = T.found[i]![j]![g];
          return h?.spot && !h.not ? [{ i, j, p: h.spot }] : [];
        }),
      }))
      .filter((x) => x.used.length >= Math.max(2, rest.length * 0.5) && !readings(T, x.used));
    if (!by.length) break;
    const top = Math.max(...by.map((x) => x.used.length)),
      some = by
        .filter((x) => x.used.length >= top * 0.9)
        .map((x) => {
          const t: Table = { ...x, things: pairsOf(x.used, (a, b) => a.j === b.j), points: pairsOf(x.used, (a, b) => a.i === b.i) };
          return { t, n: others(T, t).things.length + others(T, t).points.length };
        })
        .sort((a, b) => a.n - b.n);
    // The person may have picked these rows out in a table of their own.
    const t = some[0]!.t;
    out.push(t);
    rest = rest.filter(({ i, j }) => !t.used.some((u) => u.i === i && u.j === j));
  }
  return out;
}

/** A row or a column worked out from the others beside it, or how far they spread. */
const DERIVED =
  /\b(?:s\.?d|s\.?e|sem|std|stdev|standard (?:deviation|error)|variance|range|ci|95%|p|t|z|r|df|change|diff(?:erence)?|gap|gain|rank|uncertainty|error|\u00b1|min|max|minimum|maximum|n|no\.? of (?:readings|trials|samples)|sample size|count|%|per ?cent)\b|^[±%]|^[\u0394Δ]/i;
const WORKED =
  /^(?:the )?(?:mean |average |net |overall |% |percentage |per cent )?(?:difference|diff|change|gap|ratio|p[ -]?value|t[ -]?(?:test|value)|chi|s\.?d\.?|s\.?e\.?|standard|range|n|sample|base|significance|uncertainty|error|total|rank)\b/i;
const READING = /^(?:[A-Za-z]{1,12}\.?\s*)?#?\d+$/;
const besides = (p: Spot): string[] => [...p.side, ...(p.block ? [p.block] : []), ...p.titles].filter(Boolean),
  atop = (p: Spot): string[] => p.heads.filter(Boolean);
/** A code as the key spells it, and "mean Flat" as Flat when the averages were copied. */
function plainly(T: Tracer, t: Table, whole = false): (l: string) => string {
  const sums = !whole && t.used.filter((u) => u.p.sum).length > t.used.length / 2;
  return (l) => {
    const k = squash(l).toLowerCase();
    return (
      (/^[a-z]{0,2}\d{0,3}$/.test(k) ? T.meaning(k) : undefined) ??
      (sums ? l.replace(/^(?:mean|average|total|sum|median)(?:\s+(?:of|for))?[\s:]+(?=[A-Za-z0-9])/i, "") : l)
    );
  };
}
/** What a row or a column of the table is called: the first of its labels that isn't the same all the way along, or two of them when one is shared ("1, desk" and "2, desk"). */
export function naming(T: Tracer, t: Table, which: "r" | "c", whole = false): (p: Spot) => string {
  const labels = which === "r" ? besides : atop,
    all = t.used.map((u) => labels(u.p)),
    same = new Set(all.length > 1 ? (all[0] ?? []).filter((x) => all.every((q) => q.includes(x))) : []),
    said = plainly(T, t, whole);
  const own = (p: Spot) => labels(p).filter((x) => !same.has(x)),
    first = (p: Spot) => own(p)[0] ?? labels(p)[0] ?? "",
    dim = (which === "r") === (t.things !== "along") ? "i" : "j",
    number = (x: string) => /^[\d.]+$/.test(x);
  const twice = t.used.some((u) => t.used.some((v) => u[dim] !== v[dim] && u.p[which] !== v.p[which] && first(u.p) === first(v.p)));
  return (p) =>
    twice
      ? own(p)
          .slice(0, 2)
          .sort((a, b) => Number(number(b)) - Number(number(a)))
          .map(said)
          .join(", ")
      : said(first(p));
}
/** Things and points both run down the page, "Ash" over a row for each side of it: which of a row's labels is the thing's, and which the point's. */
export function stacked(t: Table): { thing: (p: Spot) => string; point: (p: Spot) => string } | null {
  if (t.things !== "down" || t.points !== "down") return null;
  const slots: ((p: Spot) => string)[] = [
    (p) => p.side[0] ?? "",
    (p) => p.side[1] ?? "",
    (p) => p.block ?? "",
    (p) => p.titles[0] ?? "",
    (p) => p.titles[1] ?? "",
  ];
  const tells = (dim: "i" | "j") =>
      slots.find((f) => {
        const by = new Map<number, string>();
        for (const u of t.used) {
          const l = f(u.p).toLowerCase(),
            had = by.get(u[dim]);
          if (!l || (had !== undefined && had !== l)) return false;
          by.set(u[dim], l);
        }
        return by.size > 1 && new Set(by.values()).size === by.size;
      }),
    thing = tells("i"),
    point = tells("j");
  return thing && point && thing !== point ? { thing, point } : null;
}
type Other = {
  things: string[];
  points: string[];
  more: string[];
  /** Things and points of the table that were copied. */ had: { things: number; points: number };
  /** The other things' own numbers, in the columns that were copied. */ rest: { name: string; spots: Spot[] }[];
  /** And the other steps'. */ steps: { name: string; spots: Spot[] }[];
};
/** The row or the column that the copied names were read from: "Cup, 0, 5, 10" over the numbers, "1994/95" beside them. It names what is drawn, so it is never left out of it. */
function givesNames(T: Tracer, t: Table, which: "r" | "c", at: number): boolean {
  const s = T.sheets[t.g]!,
    way = which === "r" ? "along" : "down",
    low = (x: string) => squash(x).toLowerCase(),
    l = t.used.filter((u) => (which === "r" ? at < u.p.r : at !== u.p.c));
  if (l.length < t.used.length) return false;
  const cell = (u: Used) => low(which === "r" ? s.cell(at, u.p.c) : s.cell(u.p.r, at)),
    is = (name: string, x: string) => !!x && (low(name) === x || ` ${low(name).replace(/[(),:]/g, " ")} `.includes(` ${x} `)),
    said = (dim: "i" | "j") => {
      const names = dim === "i" ? T.q.rows.map((r) => r.name) : T.q.across;
      return (
        names.length > 1 &&
        /* The same number twice may have been found at one of its two places. */ l.filter((u) => is(names[u[dim]] ?? "", cell(u))).length >=
          Math.max(2, l.length * 0.7)
      );
    };
  if ((t.things === way && said("i")) || (t.points === way && said("j"))) return true;
  // Steps along the top of a table with no other heading, where one of them was copied: "Cup, 0, 5, 10, 20".
  const n =
    which === "r" && l.every((u) => !u.p.heads.length) && s.cell(at, 0) && s.num[at]!.slice(1).every((w, c) => w.length || !s.cell(at, c + 1))
      ? s.num[at]!.slice(1).flatMap((w) => (w.length ? [w[0]!.v] : []))
      : [];
  return n.length > 2 && !s.num.slice(0, at).some((r) => r.some((w) => w.length)) && n.every((v, k) => !k || v > n[k - 1]!) && t.points !== "down";
}
/** The rest of a table: the other things, the other points, and what else was measured. */
export function others(T: Tracer, t: Table): Other {
  const s = T.sheets[t.g]!,
    met = T.found.flat().flatMap((h) => (h[t.g]?.spot ? [h[t.g]!.spot!] : [])),
    rs = new Set([...t.used.map((u) => u.p), ...met].map((p) => p.r)),
    cs = new Set([...t.used.map((u) => u.p), ...met].map((p) => p.c)),
    sums = t.used.filter((u) => u.p.sum).length > t.used.length / 2,
    out: Other = { things: [], points: [], more: [], had: { things: 0, points: 0 }, rest: [], steps: [] };
  const units = new Map<string, string>();
  for (const u of t.used) {
    units.set(`c${u.p.c}`, u.p.w[0]!.unit ?? "");
    units.set(`r${u.p.r}`, u.p.w[0]!.unit ?? "");
  }
  // "Mean" stands for the readings beside it. "Mean long axis (mm)" is a measure of its own, and so is the next column.
  const told =
    sums &&
    (t.things ?? t.points) === "down" &&
    t.used.every((u) => /^(?:mean|average|median|total)\s+\S*[A-Za-z]{2}/i.test(u.p.heads[0] ?? "") && !isSum(u.p.side.slice(0, 1)));
  const heads = new Set(t.used.map((u) => `${u.p.c}|${u.p.heads[0] ?? ""}`)),
    sides = new Set(t.used.map((u) => `${u.p.r}|${u.p.side[0] ?? ""}`)),
    fair = (p: Spot, column = false) =>
      !p.index && (p.sum === sums || (column && told && !!p.heads[0] && !READING.test(p.heads[0]) && !isSum(p.side.slice(0, 1))));
  const lines = (which: "r" | "c") => {
    const mine = which === "r" ? rs : cs,
      cross = which === "r" ? cs : rs,
      by = new Map<number, Spot[]>();
    for (const p of s.spots) {
      const at = p[which];
      if (mine.has(at) || !fair(p, which === "c") || (which === "r" ? s.nameRows : s.nameCols).includes(at)) continue;
      const k = which === "r" ? p.c : p.r;
      if (
        !cross.has(k) ||
        (!(which === "c" && told) && (units.get(which === "r" ? `c${k}` : `r${k}`) ?? "") !== (p.w[0]!.unit ?? "")) ||
        !(which === "r" ? heads.has(`${p.c}|${p.heads[0] ?? ""}`) : sides.has(`${p.r}|${p.side[0] ?? ""}`))
      )
        continue;
      const l = by.get(at);
      if (l) l.push(p);
      else by.set(at, [p]);
    }
    return [...by].filter(([at]) => !givesNames(T, t, which, at)).map(([, l]) => l);
  };
  const size = t.used
      .map((u) => Math.abs(u.p.w[0]!.v))
      .filter((v) => v > 0)
      .sort((a, b) => a - b),
    mid = size[size.length >> 1] ?? 0,
    far = (l: Spot[]) => {
      const v = l
          .map((p) => Math.abs(p.w[0]!.v))
          .filter((x) => x > 0)
          .sort((a, b) => a - b),
        m = v[v.length >> 1] ?? 0;
      return mid > 0 && m > 0 && size.at(-1)! < mid * 40 && (m > size.at(-1)! * 30 || m < size[0]! / 30);
    };
  const names = (which: "r" | "c") => naming(T, t, which);
  const both = stacked(t);
  if (both) {
    const seen = (f: (p: Spot) => string) => new Set(t.used.map((u) => squash(f(u.p)).toLowerCase())),
      T1 = seen(both.thing),
      P1 = seen(both.point),
      rest = s.spots.filter((p) => !rs.has(p.r) && cs.has(p.c) && fair(p) && !s.nameRows.includes(p.r)),
      pick = (f: (p: Spot) => string, had: Set<string>, l: Spot[]) => [
        ...new Set(l.map((p) => squash(f(p))).filter((n) => n && !had.has(n.toLowerCase()) && !isSum([n]) && !WORKED.test(n))),
      ];
    out.things.push(
      ...pick(
        both.thing,
        T1,
        rest.filter((p) => P1.has(squash(both.point(p)).toLowerCase())),
      ),
    );
    out.points.push(
      ...pick(
        both.point,
        P1,
        rest.filter((p) => T1.has(squash(both.thing(p)).toLowerCase())),
      ),
    );
    out.had = { things: T1.size, points: P1.size };
  }
  for (const which of both ? (["c"] as const) : (["r", "c"] as const)) {
    const way = which === "r" ? "down" : "along",
      name = names(which),
      /* As the table writes it, for a measure of its own. */ whole = naming(T, t, which, true),
      copiedNames = new Set(t.used.map((u) => squash(name(u.p)).toLowerCase())),
      found = lines(which).flatMap((l) => {
        const n = squash(name(l[0]!));
        return n && !copiedNames.has(n.toLowerCase()) && !isSum([n]) && !WORKED.test(n) && (which === "r" || l.length >= rs.size / 2)
          ? [{ n, far: far(l), as: squash(whole(l[0]!)) || n, spots: l }]
          : [];
      }),
      /* "Badly" down twenty rows of a diary says what kind each row is. It names none of them, and the first of them is nobody's number. */ kinds = (
        n: string,
      ) => which === "r" && found.filter((y) => y.n === n).length >= 3,
      uniq = found.filter((x, k) => found.findIndex((y) => y.n === x.n) === k && !kinds(x.n));
    const things = t.things === way,
      points = t.points === way,
      had = copiedNames.size,
      mine = things ? T.q.rows.map((r) => r.name) : T.q.across,
      timed = (s: string) => !!whenOf(s) || /^[^A-Za-z]*\d/.test(s),
      times = points && [...copiedNames].every(timed);
    // "Gross margin, Hobbin & Rye" is another number for a company that is there, and a row of populations is no kind of shop.
    const other = (x: { n: string; far: boolean }) =>
      x.far ||
      (times && !timed(x.n)) ||
      (things &&
        T.q.rows.length > 1 &&
        mine.some(
          (m, k) =>
            speaksOf(
              x.n,
              m,
              mine.filter((_, z) => z !== k),
            ) >= 0.5,
        ));
    if (things || points) {
      const same = uniq.filter((x) => !other(x)).map((x) => x.n);
      if (things) {
        out.things.push(...same);
        out.had.things = had;
        if (which === "r") out.rest.push(...uniq.filter((x) => same.includes(x.n)).map((x) => ({ name: x.n, spots: x.spots })));
      } else {
        out.points.push(...same);
        out.had.points = had;
        out.steps.push(...uniq.filter((x) => same.includes(x.n)).map((x) => ({ name: x.n, spots: x.spots })));
      }
      out.more.push(
        ...uniq
          .filter(other)
          .map((x) => x.as)
          .filter((n) => /[A-Za-z]{2}/.test(n)),
      );
    } else
      out.more.push(
        ...uniq
          .filter((x) => !DERIVED.test(x.n))
          .map((x) => x.as)
          .filter((n) => /[A-Za-z]{2}/.test(n) && n.length < 60),
      );
  }
  return out;
}

/** The names a sentence speaks of, out of those that were left out. */
export function named(text: string, left: string[], have: string[]): string[] {
  const said = wordsOf(text),
    known = have.flatMap((h) => wordsOf(h)),
    is = (a: Word, l: Word[]) => l.some((b) => sameWord(a, b) >= 0.9);
  return left.filter((n, i) => {
    const w = wordsOf(n).filter((x) => !x.small && !is(x, known));
    return w.length > 0 && w.every((x) => is(x, said)) && speaksOf(text, n, [...left.filter((_, k) => k !== i), ...have]) >= 0.85;
  });
}

/** The words of everything the person gave, so a name none of it holds can be told. */
function vocabulary(paper: Paper): Word[] {
  const seen = new Map<string, Word>(),
    add = (s: string) => {
      for (const w of wordsOf(s)) seen.set(w.w, w);
    };
  add(paper.text);
  for (const g of [...paper.grids, ...paper.long]) {
    add(g.name);
    for (const r of g.cells) for (const c of r) if (c) add(c);
  }
  for (const f of paper.facts) add(f.words);
  return [...seen.values()];
}
/** Some row of a table, or some sentence, that holds both names: a key, or "Elm Grove (S1)". */
export function linked(T: Tracer, t: Table, paper: Paper, a: string, b: string): boolean {
  // Two headings side by side are two things.
  const x = new Names([a], [a]),
    low = squash(b).toLowerCase(),
    key = (g: Grid, r: number) => {
      const k = paper.grids.indexOf(g);
      return !(k >= 0 && (T.sheets[k]!.head[r] || (k === t.g && t.things === "along")));
    };
  for (const g of [...paper.grids, ...paper.long])
    for (const [n, r] of g.cells.entries()) {
      if (!key(g, n)) continue;
      const cells = r.map((c) => squash(c)).filter(Boolean);
      if (cells.some((c) => c.toLowerCase() === low) && cells.some((c) => c.toLowerCase() !== low && x.of([c])[0]! >= 0.85)) return true;
    }
  // "Elm Grove (S1)", "S1 is Elm Grove": side by side in a sentence, with nothing between them but a mark or "is".
  const JOIN = "(?:(?:is|was|are|means|meaning|called|stands for|i\\.?e\\.?)\\s+)?(?:the\\s+|an?\\s+)?",
    after = new RegExp(`^[^A-Za-z0-9]*${JOIN}`, "i"),
    before = new RegExp(`[^A-Za-z0-9]*${JOIN}$`, "i"),
    n = a.length + 3;
  return paper.text.split(/(?<=[.!?])\s|\n/).some((s) => {
    const l = s.toLowerCase(),
      code = /^[a-z]{0,3}\d{0,3}$/.test(low),
      near = (x: string, at: RegExp) => code || /[^\s\w]|\b(?:is|was|are|means|called)\b/i.test(at.exec(x)?.[0] ?? "");
    for (let k = l.indexOf(low); k >= 0; k = l.indexOf(low, k + 1)) {
      const x = s.slice(0, k),
        y = s.slice(k + low.length);
      if (
        (near(x, before) && speaksOf(x.replace(before, "").slice(-n), a) >= 0.85) ||
        (near(y, after) && speaksOf(y.replace(after, "").slice(0, n), a) >= 0.85)
      )
        return true;
    }
    return false;
  });
}
/** Where each number was placed in the end, which may be a second table with the same numbers. */
export const placedIn = (T: Tracer, tr: Trace[][]): Table[] =>
  T.sheets.flatMap((_, g): Table[] => {
    const used = tr.flatMap((r, i) =>
      r.flatMap((x, j) => (x.hit?.spot?.g === g && (x.is === "placed" || x.is === "line") ? [{ i, j, p: x.hit.spot }] : [])),
    );
    return used.length > 1 ? [{ g, used, things: pairsOf(used, (a, b) => a.j === b.j), points: pairsOf(used, (a, b) => a.i === b.i) }] : [];
  });
/** Rows whose name isn't the one beside their numbers: a name from another table, or one that is nowhere in the material. The name the table gives, by row. */
export type WrongName = { i: number; there: string; from: "elsewhere" | "nowhere" | /** The table has only a bare number for it. */ "doubt" };
export function wrongNames(T: Tracer, tables: Table[], rows: string[], paper: Paper, tr: Trace[][]): WrongName[] {
  const out: WrongName[] = [];
  let words: Word[] | null = null;
  const placed = placedIn(T, tr);
  for (const t of [...tables, ...placed]) {
    if (!t.things || rows.length < 2) continue;
    const name = stacked(t)?.thing ?? naming(T, t, t.things === "down" ? "r" : "c"),
      labels = t.things === "down" ? besides : atop;
    const by = rows.map((_, i) => t.used.filter((u) => u.i === i)),
      near = by.map((l) =>
        Math.max(
          -1,
          ...l.map((u) =>
            T.named(
              t.g,
              labels(u.p).filter((x) => !u.p.titles.slice(1).includes(x)),
              u.i,
            ),
          ),
        ),
      ),
      beside = near.filter((f) => f >= 0.5).length >= Math.max(2, rows.length / 2),
      /* A title at the head of the sheet is no name for the first block under it. */ fit = by.map((l, i) =>
        beside ? near[i]! : Math.max(-1, ...l.map((u) => T.named(t.g, labels(u.p), u.i))),
      ),
      label = (l: Used[]) => (l[0] ? name(l[0].p) : ""),
      known = fit.filter((f) => f >= 0.5).length;
    for (const [i, l] of by.entries()) {
      const there = squash(label(l));
      if (!l.length || fit[i]! >= 0.25 || !there || out.some((x) => x.i === i) || new Set(l.map((u) => label([u]))).size > 1) continue;
      if (rows.some((r, k) => k !== i && fit[k]! >= 0.25 && squash(label(by[k]!)).toLowerCase() === there.toLowerCase())) continue; // the table's name is another row's already
      words ??= vocabulary(paper);
      const mine = wordsOf(rows[i]!).filter((w) => !w.small),
        missing = mine.filter((w) => !words!.some((q) => sameWord(w, q) >= 0.6)).length,
        none = mine.length > 0 && missing > mine.length / 2;
      const bare = !/[A-Za-z]{2}|[A-Za-z]\d|\d\s?[-\u2013]\s?\d|^[<>]|\d\+$/.test(there);
      if (none) out.push({ i, there, from: bare ? "doubt" : "nowhere" });
      else if (!linked(T, t, paper, rows[i]!, there))
        out.push({ i, there, from: !bare && known >= 2 && known >= rows.length / 2 ? "elsewhere" : "doubt" });
    }
  }
  return out;
}
/** The numbers of a dot plot all stand under a heading that isn't the measure's, while another column's is. */
export function wrongColumn(T: Tracer, tables: Table[], measure: string): string | null {
  const t = tables[0];
  if (!t || t.things !== "down" || new Set(t.used.map((u) => u.p.c)).size !== 1) return null;
  const s = T.sheets[t.g]!,
    m = new Names(
      [measure],
      s.spots.flatMap((p) => p.heads),
    ),
    c = t.used[0]!.p.c,
    mine = m.of(t.used[0]!.p.heads)[0]!;
  if (mine >= 0.3) return null;
  const rs = new Set(t.used.map((u) => u.p.r)),
    heads = new Map<number, Spot>();
  for (const p of s.spots) if (rs.has(p.r) && p.c !== c && !p.index) heads.set(p.c, p);
  const best = [...heads.values()].map((p) => ({ p, f: m.of(p.heads)[0]! })).sort((a, b) => b.f - a.f)[0];
  return best && best.f >= 0.85 ? (best.p.heads[0] ?? null) : null;
}
