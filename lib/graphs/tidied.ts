import { parseDay, squash } from "./num";
import { isReading } from "./heads";
import type { RawTable } from "./read";

/**
 * The rows under a file's headings as people keep them: a heading typed again half way down, a note under the last row, a name given once for the rows under it, a name on a line
 * of its own over each group. Each is told by the shape of the whole table and said in "How the data was read". Nothing is filled in that the sheet doesn't say.
 */
const at = (r: readonly string[] | undefined, c: number): string => squash(r?.[c] ?? ""),
  full = (r: readonly string[]): number => r.filter((x) => x.trim()).length,
  low = (s: string): string => squash(s).toLowerCase(),
  first = (r: readonly string[]): string => squash(r.find((x) => x.trim()) ?? ""),
  word = (s: string): string => `\u201c${s.replace(/["\u201c\u201d]/g, "").slice(0, 30)}\u201d`;
/** Lines that are no row of anything, by their first words. */
const REMARK = /^(?:(?:notes?|n\.?\s?b\.?|key|source|remarks?)\b\s*[:.,-])/i,
  SUMS = /^(?:(?:grand|sub)[ -]?)?(?:totals?|sum|mean|average|avg|overall|median)\b/i;
/** The columns that hold readings in most of their filled cells. */
function counted(rows: readonly string[][], wide: number): Set<number> {
  const out = new Set<number>();
  for (let c = 0; c < wide; c++) {
    const v = rows.map((r) => at(r, c)).filter(Boolean);
    if (v.length > 2 && v.filter(isReading).length >= v.length * 0.7) out.add(c);
  }
  return out;
}
/** A name written once, over blanks that mean "the same": each block under it goes through the same steps, or the cells are joined into one. */
function filledDown(
  rows: readonly string[][],
  c: number,
  counts: boolean,
  joined: (k: number, c: number) => string | undefined,
): { rows: string[][]; of: number } | null {
  const own = rows.map((r, k) => (SUMS.test(at(r, c)) ? null : at(r, c) || joined(k, c) || "")),
    out = rows.map((r) => [...r]),
    blocks: { name: string; steps: string[] }[] = [];
  let on = "",
    of = 0,
    byCell = true;
  for (let k = 0; k < rows.length; k++) {
    if (own[k] === null) continue;
    if (own[k]) {
      if (at(rows[k], c)) blocks.push({ name: own[k]!, steps: [] });
      else {
        out[k]![c] = own[k]!;
        of++;
      }
      on = own[k]!;
    } else {
      if (!on || (full(rows[k]!) < 2 && !at(rows[k], c + 1))) return null;
      out[k]![c] = on;
      byCell = false;
      of++;
    }
    blocks.at(-1)?.steps.push(low(at(rows[k], c + 1)));
  }
  if (!of || blocks.length < 2 || blocks.some((b) => b.name.length > 40)) return null;
  if (byCell) return { rows: out, of };
  // Nothing joins the cells, so the rest of the sheet has to say it: names that come once, and the same steps beside each.
  const names = new Set(blocks.map((b) => low(b.name))),
    same = blocks.filter(
      (b, i) => b.steps.length > 1 && blocks.some((q, k) => k !== i && b.steps.filter((s) => s && q.steps.includes(s)).length * 2 >= b.steps.length),
    );
  // "windy" beside the first of three sites is that site's, however like the counts beside them are. Doses that go up by the same steps in every block are the block's own.
  if (
    counts &&
    c &&
    !(
      rows[0]!.length > c + 2 &&
      blocks.every(
        (b) =>
          b.steps.length > 2 && b.steps.join("|") === blocks[0]!.steps.join("|") && b.steps.every((s, i) => !i || Number(s) > Number(b.steps[i - 1])),
      )
    )
  )
    return null;
  return names.size === blocks.length &&
    of >= blocks.length &&
    same.length >= blocks.length * 0.8 &&
    blocks.every((b) => new Set(b.steps).size === b.steps.length)
    ? { rows: out, of }
    : null;
}
/** A name by itself on a line over each group of rows: "Control", then its pots. The first line under the headings is one of them, and each has three rows or more. */
function sections(
  rows: readonly string[][],
  wide: number,
  gap: (k: number) => boolean,
  least = 3,
): { rows: string[][]; is: string[]; days: boolean } | null {
  if (wide < least || rows.length < 6) return null;
  const alone = rows.map((r) => full(r) === 1 && !!at(r, 0)),
    names = rows.flatMap((r, k) => (alone[k] ? [at(r, 0).replace(/:$/, "")] : [])),
    /* "4/3" and "4 March" are days too, in a year that nobody wrote down. */ days =
      names.length > 0 &&
      names.every((s) => parseDay(`${s} 2024`)?.grain === "day" || parseDay(`${s}/2024`)?.grain === "day" || parseDay(s)?.grain === "day");
  // Of two columns, only blocks with an empty line between them: names in with the readings are looked for by those that search a file for a graph's own numbers.
  if (wide < 3 && !alone.every((x, k) => !x || !k || gap(k))) return null;
  if (!alone[0] || names.length < 2 || names.length * 3 > rows.length || new Set(names.map(low)).size < names.length) return null;
  if (
    !days &&
    names.some((s) => s.length > 40 || s.split(" ").length > 6 || /[.!?]$/.test(s) || isReading(s) || !/\p{L}{2}/u.test(s) || SUMS.test(s))
  )
    return null;
  const is: string[] = [],
    kept: string[][] = [];
  let on = "",
    under = 3;
  for (let k = 0; k < rows.length; k++) {
    if (alone[k]) {
      if (under < 3) return null;
      on = at(rows[k], 0).replace(/:$/, "");
      under = 0;
    } else {
      // "Gross profit" after a blank row belongs to no group over it.
      if (under && gap(k)) on = "";
      kept.push(rows[k]!);
      is.push(on);
      if (full(rows[k]!) > 1) under++;
    }
  }
  if (under < 3) return null;
  // Somebody who never came has a line with a name and nothing else too. So something has to say that these are groups: a colon, a gap over each, a sum of its own, one word that
  // they share ("Run 1", "Run 2"), days, or rows that start alike in each.
  const heads = rows.flatMap((_, k) => (alone[k] ? [k] : [])),
    starts = kept.map((r) => low(at(r, 0))),
    stem = (s: string) => low(s).replace(/\s*(?:\d+|[a-z])$/, ""),
    stems = names.map(stem),
    // "Boat A" with nothing beside it, over "Boat B" and "Boat C", is a boat that never left.
    own = starts.some((s) => s && stem(s) !== s && stems.includes(stem(s))),
    told =
      days ||
      heads.every((k) => /:$/.test(at(rows[k], 0))) ||
      heads.slice(1).every(gap) ||
      (!own && stems[0]! !== low(names[0]!) && stems.every((s) => s && s === stems[0])) ||
      starts.some((s) => SUMS.test(s)) ||
      starts.filter((s) => isReading(s)).length > starts.length * 0.8 ||
      starts.filter((s, i) => s && starts.some((q, k) => q === s && is[k] !== is[i])).length * 2 >= starts.length;
  return told ? { rows: kept, is, days } : null;
}
/** What the rows of a table say beside their readings, read as they were meant. `tops` are its headings as they were typed, `line` gives each row's place in the file, and
 * `joined` the name of cells joined down a column. */
export function tidied(
  raw: RawTable,
  {
    tops,
    line,
    joined = () => undefined,
  }: { tops: readonly string[][]; line?: readonly number[]; joined?: (k: number, c: number) => string | undefined },
): RawTable {
  if (!["csv", "sheet"].includes(raw.from.kind) || raw.rows.length > 2000 || raw.more) return raw;
  const notes: string[] = [],
    apart: string[] = [],
    over: string[] = [];
  let head = raw.head,
    rows = raw.rows,
    place = rows.map((_, k) => k);
  const wide = head.length,
    drop = (gone: (r: string[], k: number) => boolean): string[][] => {
      const out = rows.filter((r, k) => gone(r, k));
      if (out.length) {
        const keep = rows.map((r, k) => !gone(r, k));
        place = place.filter((_, k) => keep[k]);
        rows = rows.filter((_, k) => keep[k]);
        apart.push(...out.map(first));
      }
      return out;
    };
  // The heading once more, where a sheet was printed on pages or two weeks were pasted under one another.
  // "Week 1" over the first of them and "Week 2" over the next: the line over the headings is the name of the first group.
  const flat = (r: readonly string[]) => r.map(low).join("\t").trimEnd(),
    typed = new Set(tops.filter((r) => full(r) > 1).map(flat)),
    lone = (r?: readonly string[]) => !!r && full(r) === 1 && !!at(r, 0),
    said = squash(raw.over?.at(-1) ?? ""),
    each =
      rows.some((r) => typed.has(flat(r))) && rows.every((r, k) => !typed.has(flat(r)) || lone(rows[k - 1]) || typed.has(flat(rows[k - 1] ?? []))),
    all = drop((r) => typed.has(flat(r))),
    again = all.filter((r) => flat(r) === flat(all[0]!));
  if (again.length)
    notes.push(
      `The headings are typed ${again.length === 1 ? "once more" : `${again.length} more times`} further down, and ${again.length === 1 ? "that row is" : "those rows are"} left out.`,
    );
  // Notes at the foot, whose commas made cells of them.
  const nums = counted(rows, wide),
    gap = (k: number) => !!line && k > 0 && line[place[k]!]! > line[place[k - 1]!]! + 1;
  if (nums.size) {
    let end = rows.length;
    const counts = (r: string[]) => r.some((x, c) => nums.has(c) && isReading(squash(x))),
      // "*Ferry Gate, 31" is a row with a star to it, and "* counted twice, at noon" is what the star means.
      remark = (r: string[]) => REMARK.test(first(r)) || (/^\*+\s*\S/.test(first(r)) && !counts(r)),
      // "St Mary at the Hill, silent, cracked" is a tower with no bells. A sentence that its commas cut up has more words than that.
      wordy = (r: string[]) =>
        full(r) > 1 &&
        !counts(r) &&
        first(r).split(" ").length > 3 &&
        (first(r).split(" ").length > 6 ||
          r.some((x) => /[.!?]$/.test(x.trim()) || (x.trim() && squash(x) !== first(r) && squash(x).split(" ").length > 2))),
      // "Gradient =, 0.1" is worked out from the rows and is none of them.
      result = (r: string[]) => wide > 2 && full(r) === 2 && !!at(r, 0) && /[=:]$/.test(at(r, 0)) && !/[=:]$/.test(at(rows[0], 0));
    while (end > 3 && (remark(rows[end - 1]!) || full(rows[end - 1]!) === 1 || wordy(rows[end - 1]!) || result(rows[end - 1]!))) end--;
    // Only what follows a blank row, or says that it is a note, is one.
    while (end < rows.length && !gap(end) && !remark(rows[end]!)) end++;
    const foot = rows.slice(end).filter((r) => full(r) > 1);
    if (foot.length) {
      over.push(...foot.map((r) => squash(r.filter((x) => x.trim()).join(", "))));
      drop((_, k) => k >= end);
      notes.push(`${foot.length === 1 ? "A line" : `${foot.length} lines`} under the table ${foot.length === 1 ? "is" : "are"} no part of it.`);
    }
  }
  const led = each && said ? sections([[said], ...rows], wide, (k) => k > 1 && gap(k - 1), 2) : null,
    group = led ?? sections(rows, wide, gap);
  if (group) {
    const held = new Set(head.map(low)),
      name = (group.days ? ["date", "day"] : ["group", "section"]).find((n) => !held.has(n)) ?? "part of the sheet",
      names = [...new Set(group.is.filter(Boolean))];
    apart.push(...names);
    rows = group.rows.map((r, k) => [...Array.from({ length: wide }, (_, c) => r[c] ?? ""), group.is[k]!]);
    place = [];
    head = [...head, name];
    notes.push(
      `${names.map(word).slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""} stand on lines of their own, and each is read as the ${name} of the rows under it.`,
    );
  } else
    for (const c of [0, 1]) {
      if (c >= wide - 1 || (c && nums.has(c))) break;
      if (rows.every((r) => at(r, c))) continue;
      const got = filledDown(rows, c, nums.has(c + 1), (k, q) => joined(place[k]!, q));
      if (!got) break;
      rows = got.rows;
      notes.push(`${word(at(head, c) || "The first column")} is written once for each block of rows, and stands for all of them.`);
    }
  if (!notes.length) return raw;
  return {
    ...raw,
    head,
    rows,
    notes: [...(raw.notes ?? []), ...notes],
    ...(apart.length ? { apart: [...(raw.apart ?? []), ...apart] } : {}),
    ...(over.length ? { over: [...(raw.over ?? []), ...over] } : {}),
    ...(group ? { added: head.at(-1)! } : {}),
    ...(raw.codes && group ? { codes: [...raw.codes, undefined] } : {}),
  };
}
