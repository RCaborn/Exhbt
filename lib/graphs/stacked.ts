import { READ_LIMITS } from "./limits";
import { squash } from "./num";
import { GRID_ROWS, type Grid, type RawTable } from "./read";
import { ownRows, totalsLeft } from "./table";
import type { Sentence } from "./text";

/**
 * Files of one shape, "before.csv" and "after.csv", a sheet for each site or a file for each person, are one table that somebody kept in parts. Code puts them one
 * under the other, with a column in front that says which part a row is from, by the words that tell the names of the parts apart. So a plan can ask for the one
 * against the other, which it never could of two tables.
 */
export type Stack = { all: RawTable; parts: RawTable[]; grid: Grid };
/** Up to this many parts stay tables of their own beside the whole. Of a file for each person only the whole is read. */
const STAY = 3;

const FIRST = /^(?:before|pre|baseline|control|untreated|old|initial|start|first|without|no|reference|standard)\b/i,
  YEAR = /^(?:18|19|20)\d\d$/,
  /** Names that a spreadsheet or a person in a hurry gives, and that say nothing of what is in there. */
  EMPTY = /^(?:sheet|data|file|table|export(?:ed)?|copy|results?|readings?|final|draft|new|version|v|untitled|csv)?[\s_-]*\d*$/i;
const bits = (s: string): string[] =>
  s
    .replace(/^.*\//, "")
    .replace(/\.[A-Za-z0-9]{2,5}$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    // "2024-03-08" is one day.
    .replace(/(?<!\d)((?:19|20)\d\d)[-_.]([01]\d)[-_.]([0-3]\d)(?!\d)/g, "$1\u2060$2\u2060$3")
    .split(/[\s_.,;:()[\]-]+/)
    .filter(Boolean)
    .map((w) => w.replace(/\u2060/g, "-"));
/** What the names of the parts don't share, and what it is: "before" and "after" are files, "Site A" and "Site B" sites. Null where the names say nothing. */
export function partNames(names: readonly string[], kind: "file" | "sheet" | "table" = "file"): { head: string; of: string[] } | null {
  const L = names.map(bits),
    low = L.map((l) => l.map((w) => w.toLowerCase())),
    least = Math.min(...L.map((l) => l.length));
  let a = 0,
    z = 0;
  while (a < least && low.every((l) => l[a] === low[0]![a])) a++;
  while (z < least - a && low.every((l) => l[l.length - 1 - z] === low[0]![low[0]!.length - 1 - z])) z++;
  let of = L.map((l) => l.slice(a, l.length - z).join(" ")),
    head: string = kind;
  // "results" beside "results after" differ by a word that one of them lacks, so both keep their whole names.
  if (of.some((s) => !s)) of = L.map((l) => l.join(" "));
  else {
    const word = L[0]![a - 1];
    // "Site A" is a name, and "A" by itself is none.
    if (of.every((s) => /^(?:\d{1,3}|[A-Za-z])$/.test(s))) {
      if (!word || /^\d+$/.test(word)) return null;
      of = of.map((s) => `${word} ${s}`);
      if (/^[A-Za-z]{4,}$/.test(word)) head = word.toLowerCase();
    } else if (of.every((s) => YEAR.test(s))) head = "year";
    else if (of.every((s) => /^\d{4}-\d\d-\d\d$/.test(s))) head = "date";
    else {
      const stem = of.map((s) => /^([A-Za-z]{4,})\s?\d{1,3}$/.exec(s)?.[1]?.toLowerCase());
      if (stem[0] && stem.every((s) => s === stem[0])) head = stem[0];
    }
  }
  return new Set(of.map((s) => s.toLowerCase())).size < of.length || of.some((s) => s.length > 40 || (EMPTY.test(s) && !YEAR.test(s)))
    ? null
    : { head, of };
}
const headsOf = (t: RawTable): string => t.head.map((h) => squash(h).toLowerCase()).join("\t");
/** Every column has a heading of its own. "Go, Flow, , Go, Flow" is two tables side by side on one sheet. */
const plain = (t: RawTable): boolean => {
  const own = t.head.map((h) => squash(h).toLowerCase()),
    last = own.findLastIndex(Boolean),
    full = own.filter(Boolean);
  return new Set(full).size === full.length && !own.slice(1, last).includes("");
};
/** The parts hold the same rows for the most part: a copy of a file, or the file before somebody cleaned it. */
const copies = (l: readonly RawTable[]): boolean => {
  const all = l.map((t) => new Set(t.rows.map((r) => r.map(squash).join("\t"))));
  return all.some((a, i) => all.some((b, k) => k > i && [...b].filter((r) => a.has(r)).length > 0.3 * Math.min(a.size, b.size)));
};
/** A column that has one value down the whole of each part, and another in every part, says already which is which. One remark beside one row says nothing. */
const told = (l: readonly RawTable[]): boolean =>
  l[0]!.head.some((_, c) => {
    const each = l.map((t) => new Set(t.rows.filter((r) => r.filter((x) => x.trim()).length > 1).map((r) => squash(r[c] ?? ""))));
    return each.every((s) => s.size === 1 && [...s][0]) && new Set(each.map((s) => [...s][0])).size === l.length;
  });
export function stacked(raw: readonly RawTable[], prose: Sentence[] = []): Stack[] {
  const alike = new Map<string, RawTable[]>(),
    out: Stack[] = [];
  for (const t of raw)
    if (["csv", "sheet"].includes(t.from.kind) && !t.confirm && !t.theirs && !t.lines && t.head.length > 1 && t.rows.length > 1 && plain(t))
      (alike.get(headsOf(t)) ?? alike.set(headsOf(t), []).get(headsOf(t))!).push(t);
  for (const l of alike.values()) {
    if (l.length < 2 || l.reduce((n, t) => n + t.rows.length, 0) > READ_LIMITS.rows || copies(l)) continue;
    const files = new Set(l.map((t) => t.from.file)).size,
      sheets = files === 1 && new Set(l.map((t) => t.from.part ?? "")).size === l.length;
    if (files !== l.length && !sheets) continue;
    const own = told(l),
      names = partNames(
        l.map((t) => (sheets ? (t.from.part ?? "") : t.from.file)),
        !sheets ? "file" : l[0]!.from.kind === "csv" ? "table" : "sheet",
      );
    if (!names && !own) continue;
    const order = l
        .map((_, k) => k)
        .sort((i, j) =>
          !names
            ? i - j
            : l.length === 2 && FIRST.test(names.of[i]!) !== FIRST.test(names.of[j]!)
              ? Number(FIRST.test(names.of[j]!)) - Number(FIRST.test(names.of[i]!))
              : names.of[i]!.localeCompare(names.of[j]!, "en", { numeric: true, sensitivity: "base" }),
        ),
      parts = order.map((k) => l[k]!),
      stay = parts.length <= STAY,
      first = parts[0]!,
      taken = new Set(first.head.map((h) => squash(h).toLowerCase())),
      head = !names || own ? null : taken.has(names.head) ? `from ${names.head}` : names.head,
      is = order.map((k) => names?.of[k] ?? ""),
      said = parts.map((t) => (sheets ? `\u201c${t.from.part}\u201d` : t.from.file)),
      named = said.length < 4 ? `${said.slice(0, -1).join(", ")} and ${said.at(-1)}` : `${said[0]} and ${said.length - 1} more`,
      // Each part's own totals and notes go before the parts are put together: a class's "Mean" row is no pupil.
      each = parts.map((t) => ownRows(t, prose)),
      put = (k: number, r: string[]): string[] => (head ? [is[k]!, ...r] : r),
      // "Visit 1: BEFORE the scheme, Tuesday 4 March": what stands over the headings of each part says what the part is.
      top = (of: (t: RawTable) => string[]): string[] => {
        const same = of(first).filter((s) => parts.every((t) => of(t).includes(s)));
        return [
          ...same,
          ...parts.flatMap((t, k) =>
            of(t)
              .filter((s) => !same.includes(s))
              .map((s) => (head ? `${is[k]}: ${s}` : s)),
          ),
        ];
      },
      over = [...top((t) => t.over ?? []), ...new Set(each.flatMap((q) => q.alone.map((r) => r.find((c) => c.trim()) ?? "")))].filter(Boolean),
      unit = parts.every((t) => t.unit === first.unit) ? first.unit : undefined,
      { over: _1, above: _2, caption: _3, more: _4, notes: _5, unit: _6, codes, order: answers, errors, ...rest } = first,
      front = <T,>(q: (T | undefined)[] | undefined): (T | undefined)[] | undefined => q && (head ? [undefined, ...q] : q),
      all: RawTable = {
        ...rest,
        from: { kind: first.from.kind, file: sheets ? first.from.file : named, ...(sheets ? { part: named } : {}) },
        head: head ? [head, ...first.head] : first.head,
        rows: [...(each[0]!.given ? [head ? ["", ...first.rows[0]!] : first.rows[0]!] : []), ...each.flatMap((q, k) => q.rows.map((r) => put(k, r)))],
        ...(stay ? { joined: true } : {}),
        ...(head ? { part: is } : {}),
        ...(over.length ? { over } : {}),
        apart: each.flatMap((q) => [...q.sums, ...q.worked, ...q.alone].map((r) => r.find((c) => c.trim()) ?? "")),
        ...(unit ? { unit } : {}),
        ...(codes ? { codes: front(codes) } : {}),
        ...(answers ? { order: front(answers) } : {}),
        ...(errors ? { errors: front(errors) } : {}),
        notes: [
          ...new Set(parts.flatMap((t) => t.notes ?? [])),
          ...totalsLeft(each.flatMap((q) => q.sums)),
          ...(each.some((q) => q.worked.length)
            ? [`${each.reduce((n, q) => n + q.worked.length, 0)} rows worked out from the rows over them are left out.`]
            : []),
          // Nobody else is told what a file is called: people name one after themselves.
          `${sheets ? `${named.charAt(0).toUpperCase()}${named.slice(1)}` : `${["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"][parts.length] ?? parts.length} files`} have the same columns, so they are read as one table${head ? `, and \u201c${head}\u201d says which of them a row is from` : ""}.`,
        ],
      },
      more = parts.reduce((n, t) => n + (t.more ? t.more - t.rows.length : 0), 0),
      cells = [
        ...top((t) => [...(t.above ? [t.above] : []), ...(t.over ?? [])]).map((s) => [s]),
        all.head,
        ...parts.flatMap((t, k) => t.rows.map((r) => put(k, r))),
      ];
    if (more) all.more = all.rows.length + more;
    // Parts that stay tables of their own are sent as they were typed, and one line says that they can be read as one table too.
    const line = `${head ? `${head}: ${is.join(is.length > 2 ? ", " : " or ")}. The other` : "Its"} columns are theirs: ${first.head.map(squash).join(", ")}`;
    out.push({
      all,
      parts,
      grid: {
        name: `${sheets ? `${first.from.file}, ${first.from.kind === "csv" ? "tables" : "sheets"} ` : ""}${named}, one under the other`,
        from: all.from,
        ...(stay
          ? { cells: [[line]], at: [1], n: 1, lines: [line], joined: true }
          : { cells: cells.slice(0, GRID_ROWS), at: cells.slice(0, GRID_ROWS).map((_, k) => k + 1), n: cells.length + more }),
        ...(first.comma ? { comma: true } : {}),
      },
    });
  }
  return out;
}
