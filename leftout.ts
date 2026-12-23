import { Names, sameWord, speaksOf, wordsOf, type Word } from "./alike";
import { squash } from "./num";
import type { Paper } from "./paper";
import { isSum, type Spot } from "./stands";
import type { Tracer } from "./traced";
import { whenOf } from "./when";

/**
 * All of it: the copied rows held against the table they came from. What was compared there and wasn't copied is
 * named, and so is a name that isn't the one beside its numbers.
 */
type Used = { i: number; j: number; p: Spot };
/** One table the numbers came from, and which way its things and its points run: down the side or along the top. */
export type Table = { g: number; used: Used[]; things: "down" | "along" | null; points: "down" | "along" | null };
const pairsOf = (l: Used[], same: (a: Used, b: Used) => boolean): "down" | "along" | null => { let down = 0, along = 0; for (let x = 0; x < l.length; x++) for (let y = x + 1; y < l.length; y++) { const a = l[x]!, b = l[y]!; if (!same(a, b)) continue; if (a.p.c === b.p.c && a.p.r !== b.p.r) down++; else if (a.p.r === b.p.r && a.p.c !== b.p.c) along++; } return down === 0 && along === 0 ? null : down >= along ? "down" : "along"; };

/** A file of single readings, ten of them called "before", holds an average by chance: the numbers didn't come from there. */
function readings(T: Tracer, used: Used[]): boolean {
  const many = used.filter(({ i, j, p }) => { const fits = (l: string) => T.speaks(p.g, l, i, j) >= 0.5, mine = p.side.filter(fits); return mine.length > 0 && T.sheets[p.g]!.col(p).filter((q) => q.r !== p.r && mine.every((l) => q.side.includes(l))).length > 1; }).length; return many > used.length / 2;
}
/** The tables the numbers came from, the one with most of them first. A second is read only for what the first doesn't hold. */
export function tablesOf(T: Tracer): Table[] {
  const all = T.found.flatMap((r, i) => r.map((_, j) => ({ i, j }))).filter(({ i, j }) => T.found[i]![j]!.length > 0), out: Table[] = []; let rest = all;
  while (out.length < 3 && rest.length >= Math.max(2, all.length * 0.3)) {
    const by = T.sheets.map((_, g) => ({ g, used: rest.flatMap(({ i, j }) => { const h = T.found[i]![j]![g]; return h?.spot && !h.not ? [{ i, j, p: h.spot }] : []; }) })).filter((x) => x.used.length >= Math.max(2, rest.length * 0.5) && !readings(T, x.used)); if (!by.length) break;
    const top = Math.max(...by.map((x) => x.used.length)), some = by.filter((x) => x.used.length >= top * 0.9).map((x) => { const t: Table = { ...x, things: pairsOf(x.used, (a, b) => a.j === b.j), points: pairsOf(x.used, (a, b) => a.i === b.i) }; return { t, n: others(T, t).things.length + others(T, t).points.length }; }).sort((a, b) => a.n - b.n);
    // The person may have picked these rows out in a table of their own.
    const t = some[0]!.t; out.push(t); rest = rest.filter(({ i, j }) => !t.used.some((u) => u.i === i && u.j === j));
  }
  return out;
}

/** A row or a column worked out from the others beside it, or how far they spread. */
const DERIVED = /\b(?:s\.?d|s\.?e|sem|std|stdev|standard (?:deviation|error)|variance|range|ci|95%|p|t|z|r|df|change|diff(?:erence)?|gap|gain|rank|uncertainty|error|\u00b1|min|max|minimum|maximum|n|no\.? of (?:readings|trials|samples)|sample size|count|%|per ?cent)\b|^[±%]|^[\u0394Δ]/i;
const WORKED = /^(?:the )?(?:mean |average |net |overall |% |percentage |per cent )?(?:difference|diff|change|gap|ratio|p[ -]?value|t[ -]?(?:test|value)|chi|s\.?d\.?|s\.?e\.?|standard|range|n|sample|base|significance|uncertainty|error|total|rank)\b/i;
/** A row's or a column's own name: the first of its labels that isn't the same all the way along. */
const own = (l: string[], same: Set<string>) => l.find((s) => s && !same.has(s)) ?? l[0] ?? "";
type Other = { things: string[]; points: string[]; more: string[]; /** Things and points of the table that were copied. */ had: { things: number; points: number } };
/** The rest of a table: the other things, the other points, and what else was measured. */
export function others(T: Tracer, t: Table): Other {
  const s = T.sheets[t.g]!, rs = new Set(t.used.map((u) => u.p.r)), cs = new Set(t.used.map((u) => u.p.c)), sums = t.used.filter((u) => u.p.sum).length > t.used.length / 2, out: Other = { things: [], points: [], more: [], had: { things: 0, points: 0 } };
  const units = new Map<string, string>(); for (const u of t.used) { units.set(`c${u.p.c}`, u.p.w[0]!.unit ?? ""); units.set(`r${u.p.r}`, u.p.w[0]!.unit ?? ""); }
  const heads = new Set(t.used.map((u) => `${u.p.c}|${u.p.heads[0] ?? ""}`)), sides = new Set(t.used.map((u) => `${u.p.r}|${u.p.side[0] ?? ""}`)), fair = (p: Spot) => p.sum === sums && !p.index;
  const common = (l: string[][]) => { const a = l[0] ?? []; return new Set(l.length > 1 ? a.filter((x) => l.every((q) => q.includes(x))) : []); };
  const lines = (which: "r" | "c") => {
    const mine = which === "r" ? rs : cs, cross = which === "r" ? cs : rs, by = new Map<number, Spot[]>();
    for (const p of s.spots) { const at = p[which]; if (mine.has(at) || !fair(p) || (which === "r" ? s.nameRows : s.nameCols).includes(at)) continue; const k = which === "r" ? p.c : p.r; if (!cross.has(k) || (units.get(which === "r" ? `c${k}` : `r${k}`) ?? "") !== (p.w[0]!.unit ?? "") || !(which === "r" ? heads.has(`${p.c}|${p.heads[0] ?? ""}`) : sides.has(`${p.r}|${p.side[0] ?? ""}`))) continue; const l = by.get(at); if (l) l.push(p); else by.set(at, [p]); }
    return [...by.values()];
  };
  const size = t.used.map((u) => Math.abs(u.p.w[0]!.v)).filter((v) => v > 0).sort((a, b) => a - b), mid = size[size.length >> 1] ?? 0, far = (l: Spot[]) => { const v = l.map((p) => Math.abs(p.w[0]!.v)).filter((x) => x > 0).sort((a, b) => a - b), m = v[v.length >> 1] ?? 0; return mid > 0 && m > 0 && size.at(-1)! < mid * 40 && (m > size.at(-1)! * 30 || m < size[0]! / 30); };
  const labels = (p: Spot, which: "r" | "c") => (which === "r" ? [...p.side, ...(p.block ? [p.block] : [])] : p.heads), names = (which: "r" | "c") => { const same = common(t.used.map((u) => labels(u.p, which))); return (p: Spot) => own(labels(p, which), same); };
  for (const which of ["r", "c"] as const) {
    const way = which === "r" ? "down" : "along", name = names(which), copiedNames = new Set(t.used.map((u) => squash(name(u.p)).toLowerCase())), found = lines(which).flatMap((l) => { const n = squash(name(l[0]!)); return n && !copiedNames.has(n.toLowerCase()) && !isSum([n]) && !WORKED.test(n) && (which === "r" || l.length >= rs.size / 2) ? [{ n, far: far(l) }] : []; }), uniq = found.filter((x, k) => found.findIndex((y) => y.n === x.n) === k);
    const things = t.things === way, points = t.points === way, had = copiedNames.size, mine = things ? T.q.rows.map((r) => r.name) : T.q.across, timed = (s: string) => !!whenOf(s) || /^[^A-Za-z]*\d/.test(s), times = points && [...copiedNames].every(timed);
    // "Gross margin, Hobbin & Rye" is another number for a company that is there, and a row of populations is no kind of shop.
    const other = (x: { n: string; far: boolean }) => x.far || times && !timed(x.n) || things && T.q.rows.length > 1 && mine.some((m, k) => speaksOf(x.n, m, mine.filter((_, z) => z !== k)) >= 0.5);
    if (things || points) { const same = uniq.filter((x) => !other(x)).map((x) => x.n); if (things) { out.things.push(...same); out.had.things = had; } else { out.points.push(...same); out.had.points = had; } out.more.push(...uniq.filter(other).map((x) => x.n).filter((n) => /[A-Za-z]{2}/.test(n))); } else out.more.push(...uniq.map((x) => x.n).filter((n) => !DERIVED.test(n) && /[A-Za-z]{2}/.test(n) && n.length < 60));
  }
  return out;
}

/** The names a sentence speaks of, out of those that were left out. */
export function named(text: string, left: string[], have: string[]): string[] {
  const said = wordsOf(text), known = have.flatMap((h) => wordsOf(h)), is = (a: Word, l: Word[]) => l.some((b) => sameWord(a, b) >= 0.9);
  return left.filter((n, i) => { const w = wordsOf(n).filter((x) => !x.small && !is(x, known)); return w.length > 0 && w.every((x) => is(x, said)) && speaksOf(text, n, [...left.filter((_, k) => k !== i), ...have]) >= 0.85; });
}

/** The words of everything the person gave, so a name none of it holds can be told. */
function vocabulary(paper: Paper): Word[] { const seen = new Map<string, Word>(), add = (s: string) => { for (const w of wordsOf(s)) seen.set(w.w, w); }; add(paper.text); for (const g of [...paper.grids, ...paper.long]) { add(g.name); for (const r of g.cells) for (const c of r) if (c) add(c); } for (const f of paper.facts) add(f.words); return [...seen.values()]; }
/** Some row of a table, or some sentence, that holds both names: a key, or "Elm Grove (S1)". */
function linked(paper: Paper, a: string, b: string): boolean {
  const x = new Names([a], [a]), low = squash(b).toLowerCase(); for (const g of [...paper.grids, ...paper.long]) for (const r of g.cells) { const cells = r.map((c) => squash(c)).filter(Boolean); if (cells.some((c) => c.toLowerCase() === low) && cells.some((c) => c.toLowerCase() !== low && x.of([c])[0]! >= 0.85)) return true; }
  return paper.text.split(/(?<=[.!?])\s|\n/).some((s) => s.toLowerCase().includes(low) && speaksOf(s, a) >= 0.85);
}
/** Rows whose name isn't the one beside their numbers: a name from another table, or one that is nowhere in the material. The name the table gives, by row. */
export function wrongNames(T: Tracer, tables: Table[], rows: string[], paper: Paper): { i: number; there: string; from: "elsewhere" | "nowhere" }[] {
  const out: { i: number; there: string; from: "elsewhere" | "nowhere" }[] = []; let words: Word[] | null = null;
  for (const t of tables) {
    if (!t.things || rows.length < 2) continue; const same = (() => { const l = t.used.map((u) => (t.things === "down" ? u.p.side : u.p.heads)); return new Set((l[0] ?? []).filter((x) => l.every((q) => q.includes(x)))); })();
    const by = rows.map((_, i) => t.used.filter((u) => u.i === i)), fit = by.map((l) => Math.max(-1, ...l.map((u) => T.fit(u.p, u.i, u.j).row))), label = (l: Used[]) => { const p = l[0]?.p; return p ? own([...(t.things === "down" ? p.side : p.heads), ...(p.block ? [p.block] : [])], same) : ""; }, known = fit.filter((f) => f >= 0.5).length;
    for (const [i, l] of by.entries()) {
      const there = squash(label(l)); if (!l.length || fit[i]! >= 0.25 || !/[A-Za-z]{2}|[A-Za-z]\d/.test(there) || out.some((x) => x.i === i) || new Set(l.map((u) => label([u]))).size > 1) continue;
      if (rows.some((r, k) => k !== i && fit[k]! >= 0.25 && squash(label(by[k]!)).toLowerCase() === there.toLowerCase())) continue; // the table's name is another row's already
      words ??= vocabulary(paper); const mine = wordsOf(rows[i]!).filter((w) => !w.small), missing = mine.filter((w) => !words!.some((q) => sameWord(w, q) >= 0.6)).length, none = mine.length > 0 && missing > mine.length / 2;
      if (none) out.push({ i, there, from: "nowhere" }); else if (known >= 2 && known >= rows.length / 2 && !linked(paper, rows[i]!, there)) out.push({ i, there, from: "elsewhere" });
    }
  }
  return out;
}
/** The numbers of a dot plot all stand under a heading that isn't the measure's, while another column's is. */
export function wrongColumn(T: Tracer, tables: Table[], measure: string): string | null {
  const t = tables[0]; if (!t || t.things !== "down" || new Set(t.used.map((u) => u.p.c)).size !== 1) return null; const s = T.sheets[t.g]!, m = new Names([measure], s.spots.flatMap((p) => p.heads)), c = t.used[0]!.p.c, mine = m.of(t.used[0]!.p.heads)[0]!; if (mine >= 0.3) return null;
  const rs = new Set(t.used.map((u) => u.p.r)), heads = new Map<number, Spot>(); for (const p of s.spots) if (rs.has(p.r) && p.c !== c && !p.index) heads.set(p.c, p); const best = [...heads.values()].map((p) => ({ p, f: m.of(p.heads)[0]! })).sort((a, b) => b.f - a.f)[0]; return best && best.f >= 0.85 ? best.p.heads[0] ?? null : null;
}
