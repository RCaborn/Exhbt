import { NO_ANSWER } from "./asked-file";
import { bare, type AskedPlan } from "./asked-plan";
import { numberOf } from "./asked-rows";
import { notDrawn } from "./left-said";
import { squash } from "./num";
import type { Paper } from "./paper";
import type { Grid } from "./read";
import type { Table } from "./table";
import { cellNumbers, type Written } from "./written";

/** A row that sums the others up, or says something about them, is none of them. */
const ABOUT =
  /^(?:(?:grand |sub[ -]?)?totals?|sum|overall|averages?|avg|means?|medians?|all|both|everyone|everything|combined|n|sd|s\.d\.|st(?:andard|\.)? ?dev\w*|se|range|min(?:imum)?|max(?:imum)?|diff\w*|change|ratio|target|limit|of which|including|incl\.?|p|r)(?![\p{L}\p{N}])/iu;
const words = (t: string): string[] => bare(t).match(/\p{L}{3,}|\d+/gu) ?? [];
/** "Church" for "Church (3 sites)": the source's name of a row holds every word of the plan's, or the other way round. */
const alike = (a: string, b: string): boolean => {
  const [x, y] = [words(a), words(b)],
    held = (p: string[], q: string[]) =>
      p.length > 0 && p.every((w) => q.some((v) => v === w || (w.length > 3 && v.length > 3 && (v === `${w}s` || w === `${v}s`))));
  return bare(a) === bare(b) || held(x, y) || held(y, x);
};
type Thing = { name: string; v: (Written | null)[] };
const at = (g: Grid, r: number, k: number): Written | undefined => {
  const l = cellNumbers(g.cells[r]?.[k] ?? "", g.comma);
  return l.length === 1 ? l[0] : undefined;
};
const is = (a: Written | undefined, b: Written | null): boolean => !!a && !!b && a.v === b.v && a.dp === b.dp;

/** The rows of one table that stand beside the plan's own rows and aren't among them, or null where the plan's rows are no rows of this table. */
function besides(g: Grid, things: readonly Thing[], one: string): { names: string[]; of: number } | null {
  const wide = things[0]!.v.length,
    all = g.cells.map((_, r) => r),
    // The columns the plan copied: every one of its numbers stands there, and beside its own name.
    label = (r: number, before: number): string => squash(g.cells[r]!.slice(0, before).find((c) => /\p{L}{2}/u.test(c)) ?? "");
  const used = new Set<number>(),
    cols: number[] = [];
  for (let j = 0; j < wide; j++) {
    const k = Math.max(...g.cells.map((r) => r.length)),
      own = Array.from({ length: k }, (_, c) => c).find(
        (c) => c > 0 && !used.has(c) && things.every((t) => !t.v[j] || all.some((r) => is(at(g, r, c), t.v[j]!) && alike(label(r, c), t.name))),
      );
    if (own === undefined) return null;
    used.add(own);
    cols.push(own);
  }
  const first = Math.min(...cols),
    rows = things.map((t) => all.filter((r) => alike(label(r, first), t.name) && cols.every((c, j) => !t.v[j] || is(at(g, r, c), t.v[j]!))));
  // Two rows of one name are told apart by something that the plan doesn't say.
  if (rows.some((l) => l.length !== 1) || new Set(rows.flat()).size !== things.length) return null;
  const mine = rows.flat(),
    unit = at(g, mine[0]!, cols[0]!)?.unit,
    counts = (r: number): boolean =>
      !!label(r, first) &&
      cols.every((c, j) => {
        const w = at(g, r, c);
        return !!w && w.unit === (at(g, mine.find((_, i) => things[i]!.v[j]) ?? mine[0]!, c)?.unit ?? (j ? undefined : unit));
      });
  let [lo, hi] = [Math.min(...mine), Math.max(...mine)];
  while (lo > 0 && counts(lo - 1) && g.at[lo]! - g.at[lo - 1]! === 1) lo--;
  while (hi < g.cells.length - 1 && counts(hi + 1) && g.at[hi + 1]! - g.at[hi]! === 1) hi++;
  // A table that goes on past what was read has more of them than anybody can count here.
  if (hi === g.cells.length - 1 && g.n > g.cells.length) return null;
  // "Item | 2023 | 2024" at the top of a table is its heading, and no item.
  const heads = (r: number): boolean =>
      r === 0 &&
      cols.every((c) => {
        const w = at(g, r, c)!;
        return !w.unit && w.dp === 0 && w.v >= 1500 && w.v < 2100 && /^\D*\d{4}\D*$/.test(g.cells[r]![c]!);
      }),
    rest = all.filter((r) => r >= lo && r <= hi && !mine.includes(r) && counts(r) && !heads(r) && !ABOUT.test(label(r, first))),
    names = rest.map((r) => label(r, first)),
    sum = (l: number[], c: number): number => l.reduce((a, r) => a + at(g, r, c)!.v, 0),
    // The parish at the foot of its own five kinds is what they add up to.
    whole = (r: number): boolean => {
      const others = [...mine, ...rest].filter((q) => q !== r);
      return others.length > 1 && cols.every((c) => others.every((q) => at(g, q, c)) && Math.abs(sum(others, c) - at(g, r, c)!.v) < 1e-6);
    },
    left = names.filter((_, i) => !whole(rest[i]!));
  if (new Set(left.map(bare)).size !== left.length || left.some((l) => things.some((t) => bare(t.name) === bare(l)))) return null;
  // A sheet of accounts has sales, wages and profit under one another, and nobody takes two of its eleven lines for all there were. A list of towns says "Town" over them.
  const head = squash(g.cells[lo - 1]?.[g.cells[mine[0]!]!.findIndex((c) => squash(c) === label(mine[0]!, first))] ?? "");
  if (left.length > things.length && !(squash(one) && alike(head, one))) return null;
  return { names: left, of: left.length + things.length };
}
/** The same where the file has a row for each shot or tree, and the plan's rows are kinds in one of its columns: three of the five scenes. */
function kindsLeft(tables: readonly Table[], things: readonly Thing[]): { names: string[]; of: number } | null {
  let out: { names: string[]; of: number } | null = null;
  for (const c of tables.flatMap((t) => t.cols.filter((c) => c.levels && c.lv && !c.made))) {
    // "5" is "church, school or village" in the file's own sheet of codes, under the same heading.
    const key = tables
        .filter((t) => t.n <= KINDS)
        .flatMap((t) => {
          const [code, says] = [
            t.cols.find((q) => q !== c && bare(q.name) === bare(c.name)),
            t.cols.find((q) => q.type === "label" && bare(q.name) !== bare(c.name)),
          ];
          return code && says && new Set(code.raw.map(bare)).size === t.n ? [new Map(code.raw.map((r, i) => [bare(r), says.raw[i]!]))] : [];
        })[0],
      kinds = c.levels!.flatMap((l, k) => {
        const own = key?.get(bare(l)) ?? l;
        return squash(own) && !ABOUT.test(squash(own)) && !NO_ANSWER.test(squash(own)) && c.lv!.includes(k) ? [own] : [];
      }),
      mine = things.map((t) => kinds.filter((l) => alike(l, t.name)));
    // "P27" is somebody's code, and says no kind.
    if (
      kinds.length > KINDS ||
      !kinds.every((l) => /\p{L}{3}/u.test(l)) ||
      mine.some((l) => l.length !== 1) ||
      new Set(mine.flat()).size !== things.length
    )
      continue;
    const tidy = (l: string): string =>
        kinds.every((q) => /^\d+[.)]?\s+\p{L}/u.test(squash(q))) ? squash(l).replace(/^\d+[.)]?\s+/, "") : squash(l),
      left = kinds.filter((l) => !mine.flat().includes(l)).map(tidy);
    // One column that has these and no more says that they are all there were.
    if (!out || left.length < out.names.length) out = { names: left, of: kinds.length };
  }
  return out;
}
/** A column of more kinds than this holds names, and not kinds. */
const KINDS = 24;
/**
 * "Not drawn: the bus stop and the phone call." Where the plan copied two rows or more of one table of the write-up or of a file, and the table has others of the same kind,
 * the page says which it goes without, for a reader takes three scenes to be all there were.
 */
export function passedOver(p: AskedPlan, paper: Paper): string[] {
  if (p.kind === "dates" || p.rows.some((r) => !r.name && p.rows.length > 1)) return [];
  const V = p.rows.map((r) => r.values.map((v) => numberOf(squash(v)))),
    wide = Math.max(0, ...V.map((r) => r.length)),
    down: Thing[] = p.rows.map((r, i) => ({ name: r.name, v: V[i]! })),
    over: Thing[] =
      p.across.length === wide && wide > 1 && p.kind !== "shares" && p.kind !== "cloud"
        ? p.across.map((a, j) => ({ name: a, v: V.map((r) => r[j] ?? null) }))
        : [];
  for (const [things, one] of [
    [down, p.oneIs],
    [over, p.kind === "whole" ? p.oneIs : ""],
  ] as const) {
    if (things.length < 2 || !things[0]!.v.length || things.some((t) => !t.v.some(Boolean) || t.v.length !== things[0]!.v.length)) continue;
    const found = [...paper.grids, ...paper.long].flatMap((g) => besides(g, things, one) ?? []),
      kinds = kindsLeft(paper.m.tables, things);
    if (kinds) found.push(kinds);
    if (!found.length) continue;
    // One table that has these and no more says that they are all there were.
    const least = found.sort((a, b) => a.names.length - b.names.length)[0]!;
    return notDrawn(least.names, least.of, /^\p{L}{3,}(?: \p{L}{3,})?$/u.test(squash(one)) ? squash(one).toLowerCase() : "");
  }
  return [];
}
