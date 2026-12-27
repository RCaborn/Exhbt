import { addedUp } from "./asked-added";
import { type AskedPlan, bare, type Cant, listed } from "./asked-plan";
import type { Numbers } from "./asked-numbers";
import { clockOfRows, clockSaid, colons, timeOf } from "./clock";
import { measured } from "./measure";
import type { Paper } from "./paper";
import { number } from "@/components/graphs/draw/text";
import { parseDay, squash } from "./num";
import { isSum } from "./stands";
import { meanings, Tracer } from "./traced";
import { cellNumbers, clocked, type Clock, type Written, written } from "./written";

/**
 * The numbers Haiku copied into `rows`. Each is looked for in the source, under its own row's name and its own heading. One that is nowhere, or that stands under
 * other names in a table, stops the graph, and the line says which.
 */
export function fromRows(p: AskedPlan, paper: Paper): Numbers | Cant {
  if (p.kind === "dates") return datesOf(p, paper);
  if (!p.rows.length) return { cant: "There is nothing to draw: rows are empty, and file names no table." };
  // A share is always the part and then the whole, whether the plan says so or not.
  const across = p.kind === "dots" ? [] : p.kind === "shares" && !p.across.length ? ["Part", "Whole"] : p.across,
    wide = Math.max(1, across.length);
  if (across.length < 2 && ["pairs", "sides", "whole", "cloud"].includes(p.kind))
    return { cant: `"across" names ${across.length || "none"} of the two or more numbers each row has.` };
  const odd = p.rows.find((r) => r.values.length !== wide && !(p.kind === "shares" && r.values.length === 1));
  if (odd && p.kind !== "dots") return { cant: `The row "${odd.name}" has ${odd.values.length} values, and "across" has ${across.length}.` };
  // Two dates for each thing, planned and actual, are a pair like any other, with days for numbers.
  const cells1 = p.rows.flatMap((r) => r.values.map(squash).filter(Boolean)),
    // "1:39" is a length of time under "(min:sec)", and a cloud has a scale of its own for each of its two columns.
    clocks = (p.kind === "cloud" ? [0, 1] : [null]).map((j) =>
      clockOfRows(
        j === null ? p : { ...p, measure: across[j] ?? "" },
        p.rows.flatMap((r) => (j === null ? r.values : [r.values[j] ?? ""])),
        headingsOf(
          paper,
          p.rows.flatMap((r) => r.values),
        ),
        `${p.measure}. ${paper.text}`,
      ),
    ),
    unread = clocks.find((c) => typeof c === "object"),
    clockIn = (j: number): Clock | undefined => clocks[p.kind === "cloud" ? j : 0] as Clock | undefined,
    timed = clocks.some(Boolean),
    days = !timed && cells1.some((v) => /\D/.test(v)) && cells1.every((v) => parseDay(v));
  if (typeof unread === "object") return unread;
  if (days && !["pairs", "sides"].includes(p.kind))
    return { cant: `"${cells1[0]}" is a date, and "${p.kind}" is drawn from numbers. Dated events are "dates".` };
  const pct = perCent(p, paper),
    values = p.rows.map((r) =>
      Array.from({ length: wide }, (_, j) => {
        const w = numberOf(r.values[j] ?? "", clockIn(j));
        // The whole of a percentage is 100%, and says nothing of how many there were.
        if (p.kind === "shares" && j === 1 && w?.v === 100 && (pct || numberOf(r.values[0] ?? "")?.unit === "%")) return null;
        return days ? dayOf(r.values[j] ?? "", w) : w;
      }),
    ),
    all = values.flat(),
    blank = p.rows.flatMap((r, i) => values[i]!.flatMap((v, j) => (v ? [] : [across[j] ? `${r.name}, ${across[j]}` : r.name])));
  if (blank.length === all.length) return { cant: `The rows have names and no numbers: ${listed(p.rows.map((r) => r.name))}.` };
  // A month with its litres and no butterfat has no place in a cloud. Where the source has none there either, it is left out and said so.
  const half = p.kind === "cloud" ? p.rows.filter((_, i) => values[i]!.filter(Boolean).length === 1) : [];
  if (half.length && half.length * 4 <= p.rows.length && half.every((r) => noneThere(p, r, paper))) {
    const rest = fromRows({ ...p, rows: p.rows.filter((r) => !half.includes(r)) }, paper);
    if ("cant" in rest) return rest;
    return {
      ...rest,
      notes: [
        ...rest.notes,
        `No dot for ${listed(half.map((r) => squash(r.name)))}: the table has no number there under \u201c${squash(across[half[0]!.values.findIndex((v) => !squash(v))] ?? "")}\u201d.`,
      ],
    };
  }
  // The whole of a share may be left out where the share is a percentage.
  const bad = p.kind === "shares" ? values.flatMap((r, i) => (r[0] && (r[1] || r[0].unit === "%" || pct) ? [] : [p.rows[i]!.name])) : blank;
  // A blank is a break in a line. A pair may miss one of its two and still show the other, as long as few do.
  const empty = p.kind === "lines" ? [] : p.rows.flatMap((r, i) => (values[i]!.some(Boolean) ? [] : [r.name]));
  if (["lines", "pairs", "sides"].includes(p.kind) ? blank.length * 4 > all.length || empty.length : bad.length)
    return {
      cant: `There is no number for ${listed(p.kind === "shares" ? bad : empty.length ? empty : blank)}. Copy each one, or, where the source prints none, say in "file" which column to work them out from${["dots", "pairs", "sides", "cloud"].includes(p.kind) ? ", or leave the row out" : ""}.`,
    };

  let wrong = days ? unsaid(cells1, paper) : lost(p, values, paper, clockIn);
  // Numbers that are nowhere may be a tally's cells added up, which code can prove.
  const added = wrong && !days && !timed ? Array.from({ length: wide }, (_, j) => addedUp({ ...p, across }, values, j, paper)) : [];
  if (added.some(Boolean)) wrong = lost(p, values, paper, clockIn, (j) => !!added[j] && "said" in added[j]!);
  const slip = wrong ? added.find((a) => a && "slip" in a) : null;
  if (slip && "slip" in slip) wrong = slip.slip;
  if (wrong) return { cant: wrong };
  const shares = p.kind === "shares",
    cloud = p.kind === "cloud",
    at =
      p.kind === "lines"
        ? placesOf(across, p.acrossName, paper.text)
        : across.length
          ? { v: across.map((_, j) => j), dp: 0, steps: across.map(squash) }
          : undefined,
    cells = values.flatMap((r, i) => (shares ? [{ i, j: 0, w: r[0] }] : cloud ? [{ i, j: 1, w: r[1] }] : r.map((w, j) => ({ i, j, w })))),
    units = new Set(cells.flatMap((c) => (c.w ? [c.w.unit ?? ""] : [])));
  return {
    names: p.rows.map((r) => squash(r.name)),
    inOrder: false,
    row: cells.map((c) => c.i),
    // The first number of a dot in a cloud is where it stands along the bottom.
    ...(cloud
      ? { at: { v: values.map((r) => r[0]?.v ?? null), dp: Math.max(...values.map((r) => r[0]?.dp ?? 0)) } }
      : at && !shares
        ? { at: { ...at, v: cells.map((c) => at.v[c.j]!) } }
        : {}),
    v: cells.map((c) => c.w?.v ?? null),
    ...(shares ? { of: values.map((r) => r[1]?.v ?? null), pct: values.some((r) => r[0]?.unit === "%") || pct } : {}),
    said: cells.map((c) => (!c.w || !/\d/.test(c.w.text) ? "" : clockIn(c.j) ? c.w.text : number(c.w.v, c.w.dp))),
    ...(clockIn(cloud ? 1 : 0) ? { clock: clockIn(cloud ? 1 : 0) } : {}),
    ...(cloud && clockIn(0) ? { clockAt: clockIn(0) } : at && "clockAt" in at ? { clockAt: "min" as const } : {}),
    ...(units.size === 1 && [...units][0] ? { unit: [...units][0] } : {}),
    dp: days ? 0 : Math.max(...cells.map((c) => c.w?.dp ?? 0)),
    ...(days ? { days } : {}),
    from: paper.grids.find(
      (g) =>
        !g.inText &&
        values
          .flat()
          .every((v) => !v || g.cells.some((r) => r.some((c) => cellNumbers(c, false, clocks[0] as Clock | undefined).some((w) => same(w, v))))),
    )?.from ?? { kind: "typed", file: "" },
    notes: added.flatMap((a) => (a && "said" in a ? [a.said] : [])),
  };
}
/**
 * Whether the source leaves the same cell empty. Where it stands is told by the other rows: their two numbers lie in two rows of one table, or in its two columns, whichever
 * way it is turned, and this one's other number lies in the first of them.
 */
function noneThere(p: AskedPlan, r: AskedPlan["rows"][number], paper: Paper): boolean {
  const j = r.values.findIndex((v) => !squash(v)),
    num = (raw: string | undefined): number | undefined => (raw === undefined ? undefined : cellNumbers(raw)[0]?.v),
    own = num(r.values[1 - j]),
    others = p.rows.flatMap((q) => {
      const [a, b] = [num(q.values[1 - j]), num(q.values[j])];
      return q === r || a === undefined || b === undefined ? [] : [[a, b] as const];
    });
  return paper.grids.some((g) => {
    const N = g.cells.map((c) => c.map(num)),
      mine = N.flatMap((c, i) => c.flatMap((v, k) => (v === own ? [[i, k] as const] : [])));
    if (own === undefined || mine.length !== 1) return false;
    const [i0, k0] = mine[0]!,
      votes = new Map<string, number>(),
      vote = (key: string) => votes.set(key, (votes.get(key) ?? 0) + 1);
    for (const [a, b] of others) {
      N[i0]!.forEach((v, k) => v === a && N.forEach((c, i) => i !== i0 && c[k] === b && vote(`row ${i}`)));
      N.forEach((c, i) => c[k0] === a && c.forEach((v, k) => k !== k0 && v === b && vote(`column ${k}`)));
    }
    const [key, most] = [...votes].sort((x, y) => y[1] - x[1])[0] ?? ["", 0],
      n = Number(key.split(" ")[1]);
    return most > 2 && !/\d/.test((key.startsWith("row") ? g.cells[n]?.[k0] : g.cells[i0]?.[n]) ?? "");
  });
}
const dayOf = (raw: string, w: Written | null): Written | null => {
  const d = parseDay(squash(raw));
  return d && w && { ...w, v: d.d, dp: 0, text: "", unit: undefined };
};
/** The first date that stands nowhere in the source, in words. */
export function unsaid(all: readonly string[], paper: Paper): string | null {
  // "It opened in 1849." has a full stop that is no part of the date.
  const source = ` ${bare([paper.text, ...paper.cards, ...paper.grids.flatMap((g) => g.cells.map((r) => r.join(" ")))].join(" "))} `.replace(
      /\.(?= )/g,
      "",
    ),
    gone = all.find((v) => !source.includes(` ${bare(v)} `));
  return gone === undefined ? null : `The date ${gone} is nowhere in the source.`;
}
/** Dated events: a name and its date each, as the source writes it. */
function datesOf(p: AskedPlan, paper: Paper): Numbers | Cant {
  const none = p.rows.filter((r) => !squash(r.values[0] ?? "")).map((r) => r.name);
  if (none.length) return { cant: `There is no date for ${listed(none)}. Give each row its date in "values", such as "1996" or "14 March 2019".` };
  const day = p.rows.map((r) => parseDay(squash(r.values[0]!))),
    odd = p.rows.find((_, i) => !day[i]);
  if (odd) return { cant: `"${odd.values[0]}", given for ${odd.name}, is no date.` };
  const wrong = unsaid(
    p.rows.map((r) => r.values[0]!),
    paper,
  );
  if (wrong) return { cant: wrong };
  return {
    names: p.rows.map((r) => squash(r.name)),
    inOrder: true,
    row: p.rows.map((_, i) => i),
    at: { v: day.map((d) => d!.d), dp: 0, date: true },
    v: p.rows.map(() => 1),
    dp: 0,
    from: { kind: "typed", file: "" },
    notes: [],
  };
}
/**
 * Whether the first number of a share is a percentage already, and its whole only says of how many. "7" of "1,579" can be either: the write-up knows which. Its
 * own percentages are 0.4% where 7 is a count, and 7% where it isn't. Where it gives none, the heading the number stands under says it, and else it is a count: a
 * percentage beside its whole is nearly always written with its sign.
 */
function perCent(p: AskedPlan, paper: Paper): boolean {
  if (p.kind !== "shares") return false;
  if (ofHundred(p, paper.text)) return true;
  const unit = measured(p.measure).unit === "%",
    rows = p.rows.map((r) => [numberOf(r.values[0] ?? ""), numberOf(r.values[1] ?? "")] as const);
  if (rows.some(([a]) => a && a.v > 100)) return false;
  if (!rows.every(([a, b]) => a && b && !a.unit && !b.unit && !a.dp && !b.dp && b.v > 0)) return unit;
  const said = written(`${p.title}. ${p.finding}. ${paper.text}`).filter((w) => w.unit === "%"),
    near = (x: number): boolean => said.some((w) => Math.abs(w.v - x) <= 0.5 * 10 ** -w.dp + 1e-9),
    worked = rows.filter(([a, b]) => a!.v <= b!.v && near((100 * a!.v) / b!.v)).length,
    ready = rows.filter(([a]) => said.some((w) => w.v === a!.v)).length;
  if (worked !== ready) return ready > worked;
  if (rows.some(([a, b]) => a!.v > b!.v)) return true;
  return (
    /%|\bper ?cent/i.test(
      headingsOf(
        paper,
        p.rows.map((r) => r.values[0] ?? ""),
      ),
    ) && !worked
  );
}
/** "37" of "100" beside a write-up that says 37%, in every row: hundredths, and no hundred of anything. */
const ofHundred = (p: AskedPlan, text: string): boolean => {
  const said = written(text).filter((w) => w.unit === "%");
  return (
    p.kind === "shares" &&
    p.rows.every((r) => {
      const [a, b] = [numberOf(r.values[0] ?? ""), numberOf(r.values[1] ?? "")];
      return b?.v === 100 && !!a && (a.unit === "%" || measured(p.measure).unit === "%" || said.some((w) => w.v === a.v));
    })
  );
};

export const numberOf = (raw: string, clock?: Clock): Written | null =>
  squash(raw) ? (clock && clocked(raw, clock)) || (cellNumbers(raw)[0] ?? written(raw)[0]) || null : null;
/** The headings of the columns these cells stand in, for what they say of the cells' unit. */
function headingsOf(paper: Paper, cells: readonly string[]): string {
  const own = new Set(cells.map(squash).filter(Boolean));
  return paper.grids
    .flatMap((g) => (g.cells[0] ?? []).filter((_, c) => g.cells.slice(1).filter((r) => own.has(squash(r[c] ?? ""))).length > 1))
    .join(". ");
}
const same = (a: Written, b: Written): boolean => Math.abs(Math.abs(a.v) - Math.abs(b.v)) <= 1e-9 * Math.max(1, Math.abs(a.v));

/** The first copied number that isn't where it should be, in words. */
function lost(
  p: AskedPlan,
  values: (Written | null)[][],
  paper: Paper,
  clockIn: (j: number) => Clock | undefined,
  proven: (j: number) => boolean = () => false,
): string | null {
  const clock = clockIn(0) ?? clockIn(1);
  const T = new Tracer(
      {
        rows: p.rows.map((r, i) => ({ name: r.name, values: values[i]! })),
        across: p.across,
        measure: p.measure,
        shares: p.kind === "shares",
        mixed: p.kind === "cloud",
        ...(clock ? { clock } : {}),
      },
      paper.grids,
      paper.text,
      paper.facts,
      meanings(paper.grids, paper.text),
    ),
    found = T.all(),
    // What code counted for the cards of the long files is in the source too: "4 (930)".
    told = written([paper.text, ...paper.cards].join("\n"));
  for (const [i, r] of found.entries())
    for (const [j, t] of r.entries()) {
      if (proven(j)) continue;
      const v = values[i]![j],
        // A number that a table gives to a neighbour, and not to these two names, is in the wrong place however often the words say it.
        moved = v && p.across[j] ? neighbour(paper, p.rows[i]!.name, p.across[j]!, v, clockIn(j)) : null,
        // "Participant 8" is the row called 8 under the heading Participant, and what stands there settles it.
        own =
          v && !moved
            ? (numbered(paper, p.rows[i]!.name, j, p.across, clockIn(j)) ?? ofParts(paper, `${p.rows[i]!.name} ${p.across[j] ?? ""}`, clockIn(j)))
            : null;
      if (moved) return `${v!.text}, given for ${p.rows[i]!.name}, ${p.across[j]}, stands beside it in the source, which has ${moved} there.`;
      if (
        !v ||
        own?.some((w) => same(w, v)) ||
        told.some((w) => same(w, v)) ||
        (!own && t.is !== "nowhere" && t.is !== "swap") ||
        (!own && p.across[j] && under(paper, p.rows[i]!.name, p.across[j]!, v, clockIn(j))) ||
        // A row of means or totals never answers for a person or a thing.
        (!own && t.is === "swap" && t.own?.sum && !isSum([p.rows[i]!.name, p.across[j] ?? ""]))
      )
        continue;
      const who = [p.rows[i]!.name, p.across[j]].filter(Boolean).join(", "),
        there = own?.[0]?.text ?? t.own?.w[0]?.text ?? t.there?.text;
      if (t.is === "nowhere")
        return `${v.text}, given for ${who}, is nowhere in the source.${paper.m.tables.some((t) => !t.made && t.n >= 10) ? ' If it is worked out from a file, leave rows empty and say in "file" what code must work out.' : ""}`;
      if (there) return `${v.text}, given for ${who}, stands under another name in the source, which has ${there} there.`;
    }
  return null;
}

/**
 * What a table has for a thing it calls by number alone: "Participant 8" is its row called 8 under the heading Participant. The heading over the number is the one that
 * holds a word of the name across that no other name across has: "Pain swear /10" for "Swear word" beside "Neutral word". Null where no table has such a row.
 */
function numbered(paper: Paper, name: string, j: number, across: readonly string[], clock?: Clock): Written[] | null {
  const words = (t: string): string[] => bare(t).match(/\p{L}{2,}/gu) ?? [],
    mine = words(across[j] ?? "").filter((w) => !across.some((a, k) => k !== j && words(a).includes(w))),
    others = across.flatMap((a, k) => (k === j ? [] : words(a).filter((w) => !words(across[j] ?? "").includes(w)))),
    out: Written[] = [];
  let found = false;
  for (const g of paper.grids) {
    const head = g.cells[0] ?? [],
      side = head.findIndex(
        (h, c) => /\p{L}{3}/u.test(h) && g.cells.some((r, i) => i > 0 && bare(`${h} ${r[c] ?? ""}`) === bare(name) && bare(r[c] ?? "")),
      );
    if (side < 0) continue;
    const row = g.cells.find((r, i) => i > 0 && bare(`${head[side]} ${r[side] ?? ""}`) === bare(name))!;
    head.forEach((h, c) => {
      const said = words(h);
      if (c === side || (mine.length ? !mine.some((w) => said.includes(w)) || others.some((w) => said.includes(w)) : across.length > 1)) return;
      const w = cellNumbers(row[c] ?? "", false, clock);
      if (w.length) found = true;
      out.push(...w);
    });
  }
  return found ? out : null;
}

/** What a table has where a row of one name crosses a column of the other, if that isn't this number and a cell beside it in its row or column is. */
function neighbour(paper: Paper, a: string, b: string, v: Written, clock?: Clock): string | null {
  const has = (c: string | undefined) => cellNumbers(c ?? "", false, clock).some((w) => same(w, v));
  let other: string | null = null;
  for (const [side, over] of [
    [bare(a), bare(b)],
    [bare(b), bare(a)],
  ])
    for (const g of paper.grids.filter((q) => q.cells.length > 1)) {
      // The headings are the first full row: under it, "0.5" is a number and no name.
      const top = g.cells.findIndex((r) => r.filter(squash).length * 2 > g.cells[1]!.length),
        head = g.cells[top] ?? [],
        col = head.findIndex((c, k) => k > 0 && bare(c) === over),
        row = g.cells.find((r, i) => i > top && bare(r[0] ?? "") === side);
      // A heading with nothing beside it covers several columns, and which is meant isn't plain.
      if (col < 0 || !row || !cellNumbers(row[col] ?? "", false, clock).length || (col + 1 < row.length && !squash(head[col + 1] ?? ""))) continue;
      if (has(row[col])) return null;
      if (row.some((c, k) => k > 0 && has(c)) || g.cells.some((r, i) => i > top && has(r[col]))) other ??= squash(row[col]!);
    }
  return other;
}

/** Whether a number stands on a row of its own that holds its step and a cell of its name, as in a long list with "0.1", "2" and "11.9" for "2 mM phosphate" at 0.1. */
function listedSo(paper: Paper, a: string, b: string, v: Written, clock?: Clock): boolean {
  const name = ` ${bare(a)} `,
    step = bare(b);
  return [...paper.grids, ...paper.long].some((g) =>
    g.cells.some((r) => {
      const own = r.findIndex((c) => cellNumbers(c, false, clock).some((w) => same(w, v))),
        at = r.findIndex((c, k) => k !== own && bare(c) === step);
      return own >= 0 && at >= 0 && r.some((c, k) => k !== own && k !== at && !!bare(c) && name.includes(` ${bare(c)} `));
    }),
  );
}
/** Whether a number stands where its two names meet in a table whose headings each cover several columns, such as one block of columns for each visit. */
function under(paper: Paper, a: string, b: string, v: Written, clock?: Clock): boolean {
  if (listedSo(paper, a, b, v, clock)) return true;
  return paper.grids.some((g) =>
    [
      [a, b],
      [b, a],
    ].some(([over, side]) =>
      g.cells.some((r, i) => {
        const from = r.findIndex((c) => bare(c) === bare(over!));
        if (from < 0) return false;
        const next = r.findIndex((c, k) => k > from && !!squash(c)),
          block = (q: readonly string[]) => q.slice(from, next < 0 ? undefined : next);
        return g.cells
          .slice(i + 1)
          .some((q) => block(q).some((c) => bare(c) === bare(side!)) && block(q).some((c) => cellNumbers(c, false, clock).some((w) => same(w, v))));
      }),
    ),
  );
}

/**
 * "Before, position 1" at 125 Hz: before.csv and after.csv both have a Position 1 and a row for 125 Hz, and the plan's own word says which file it means. What stands on
 * that file's row under the heading the plan names, or null where its words lead to no one place.
 */
function ofParts(paper: Paper, names: string, clock?: Clock): Written[] | null {
  const has = (words: string, c: string): boolean => !!bare(c) && words.includes(` ${bare(c)} `),
    without = (words: string, c: string): string => words.replace(` ${bare(c)} `, " "),
    said = ` ${bare(names)} `;
  for (const t of paper.m.tables) {
    const [part, ...rest] = t.cols,
      own = t.joined && part ? [...new Set(part.raw.map(squash))].filter((p) => has(said, p)) : [];
    if (own.length !== 1) continue;
    const left1 = without(said, own[0]!),
      head = rest.filter((c) => has(left1, c.name)).sort((a, b) => bare(b.name).length - bare(a.name).length)[0];
    if (!head) continue;
    const left = without(left1, head.name),
      mine = part!.raw.flatMap((p, i) => (squash(p) === own[0] ? [i] : [])),
      rows = bare(left) ? mine.filter((i) => rest.some((c) => c !== head && has(left, c.raw[i] ?? ""))) : mine;
    if (rows.length && (bare(left) || rows.length === 1)) return rows.flatMap((i) => cellNumbers(head.raw[i] ?? "", false, clock));
  }
  return null;
}

/** How many figures stand after the point, "6.1e-05" written out. */
const decimals = (t: string): number => {
  const [n, e] = t.toLowerCase().split("e");
  return Math.max(0, (n!.split(".")[1] ?? "").length - Number(e ?? 0));
};

/** Steps along the bottom as numbers where every one of them holds one and they are alike but for it, "2.5 m" and "3.5 m", "Week 1" and "Week 2". Other names stand evenly, in the order given. */
export function placesOf(
  across: readonly string[],
  name = "",
  text = "",
): { v: number[]; dp: number; steps?: string[]; said?: string[]; date?: boolean; clockAt?: "min" } {
  // "0:30" and "1:00" of a run are minutes and seconds where its scale says so. Any other time with a colon is one of the day.
  if (colons(across) && clockSaid(across, name, text) === "min") {
    const v = across.map((a) => timeOf(a, "min"));
    if (v.every((t) => t !== null) && new Set(v).size === v.length) return { v: v as number[], dp: 4, clockAt: "min" };
  }
  // Days and times stand to scale as well. A bare year is a number like any other.
  const days = across.map((a) => parseDay(squash(a)));
  if (days.every((d) => d && d.grain !== "year") && new Set(days.map((d) => d!.d)).size === days.length)
    return { v: days.map((d) => d!.d), dp: 0, date: true };
  const split = across.map((a) => /^(\D*?)([-\u2212]?\d[\d,]*(?:\.\d+)?(?:e[-+]?\d+)?)(\D*)$/i.exec(squash(a))),
    v = split.map((m) => (m ? Number(m[2]!.replace(/,/g, "").replace("\u2212", "-")) : NaN)),
    rest = new Set(split.map((m) => (m ? `${m[1]}|${m[3]}` : ""))),
    dp = Math.max(0, ...split.map((m) => decimals(m?.[2] ?? "")));
  if (v.some(Number.isNaN) || rest.size > 1 || new Set(v).size < v.length) return { v: across.map((_, j) => j), dp: 0, steps: across.map(squash) };
  const said = v.map((n, i) => ({ n, t: squash(across[i]!) })).sort((a, b) => a.n - b.n);
  return { v, dp, ...(said.length <= 24 ? { said: said.map((q) => q.t) } : {}) };
}
