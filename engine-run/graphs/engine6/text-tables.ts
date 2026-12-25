import type { RawTable } from "./read";
import { inBrackets, isGap, oddly, squash } from "./num";
import { whenOf } from "./when";
import { unitWords } from "./units";

/**
 * Tables that arrive as lines of text, which is how a table in a PDF or a Word file reaches us:
 *  A  columns kept apart by two or more spaces, tabs or pipes
 *  B  one cell to a line ("Before", "54.0", "54.8")
 *  C  a name and then the same count of numbers on each line ("H01 1.2 5 38")
 *  E  "Volunteer A: 4.5 hours, 312 ms", a name and the same units on each line
 *  F  "2.0 4.79" under "Load (N) Deflection (mm)", rows of nothing but numbers
 *  D  "Old window: 1 of 6 found the hours", a count and its whole on each line
 *  G  a whole table on one line, its headings each ending at a unit: "Load (N) Stretch (mm) 0 0 1 4.2 2 8.1"
 * Anything that doesn't repeat evenly is left as prose: a wrong table is worse than none.
 */
export const isNumberish = (s: string) =>
  (/^[~<>≈]?\s*[-+−–]?\s*[£$€]?\s*[-+−–]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?\s*(%|°C?|[a-zA-Zµ/²³]{1,5})?(\s*\([^)]*\))?\s?[*\u2020\u2021]*$/.test(
    s.trim(),
  ) &&
    /\d/.test(s.replace(/\([^)]*\)/g, ""))) ||
  inBrackets(s) ||
  oddly(s);
/** What people write where a reading is missing. */
export const isLost = (s: string) =>
  isGap(s) ||
  /^\(?(?:lost|missing|closed|shut|broken|spoilt|spoiled|void|absent|ill|away|unclear|illegible|no (?:data|reading|record|sample)|not (?:measured|recorded|taken|done|known|read|open)|n\.?[dkr]\.?|tbc|x)\)?\.?$/i.test(
    s.trim(),
  );
const CAPTION = /^\s*(table|tab\.|listing)\s*[\dA-Z]+(?:\.\d+)?\b[:.]?\s*/i;
const OTHER_CAPTION = /^\s*(fig(ure|\.)?|photo|plate|chart)\s*\d/i;

/** The tables in a text, and the text without the lines they took (page numbers standing alone are dropped too, so a sentence runs on over a page break). */
export function textTables(text: string, file: string): { tables: RawTable[]; prose: string } {
  const lines = text
    .slice(0, 2_000_000)
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00a0/g, " ").trimEnd());
  const stop = lines.findIndex((l) => /^\s*#*\s*(references|bibliography|works cited|reference list)\s*:?\s*$/i.test(l));
  const body = stop < 0 ? lines : lines.slice(0, stop);
  const out: RawTable[] = [],
    used = new Set<number>();
  const add = (head: string[], rows: string[][], i: number, caption?: string, notes: string[] = [], kind: RawTable["from"]["kind"] = "doc-table") => {
    let cap = caption;
    for (let k = i; k >= Math.max(0, i - 3) && !cap; k--) if (CAPTION.test(body[k]!)) cap = squash(body[k]!);
    for (let k = i - 1; k >= Math.max(0, i - 3) && !cap; k--) {
      if (!body[k]!.trim()) continue;
      cap = lineOver(body[k]!);
      break;
    }
    const no = CAPTION.exec(cap ?? "")?.[0]
      ?.trim()
      .replace(/[:.]$/, "");
    out.push({
      from: { kind, file, part: no ? no.toLowerCase() : `line ${i + 1}` },
      head: head.map(squash),
      rows: rows.map((r) => r.map(squash)),
      caption: cap,
      ...(notes.length ? { notes } : {}),
    });
  };
  spaced(body, used, add);
  counts(body, used, add);
  stacked(body, used, add);
  named(body, used, add);
  units(body, used, add);
  bare(body, used, add);
  together(body, used, add, (i, rest) => {
    lines[i] = rest;
  });
  const prose = lines.filter((l, i) => !used.has(i) && !/^\s*-?\s*\d{1,3}\s*-?\s*$/.test(l)).join("\n");
  return { tables: out.slice(0, 12), prose };
}
/** "Temperature in \u00b0C at noon on the first of each month." over a table with no caption says what its numbers are. */
export function lineOver(line: string): string | undefined {
  const s = squash(line.replace(/^\s*[*_>]+|[*_]+\s*$/g, "")).replace(/^(?:the|this) table (?:below )?(?:shows?|gives?|lists?|has|is)\s+/i, "");
  if (/^#/.test(s) || s.length > 140 || /[.!?]\s+[A-Z]/.test(s)) return undefined;
  const q =
    /^((?:[A-Za-z][A-Za-z'-]*\s+){0,5}[A-Za-z][A-Za-z'-]*),?\s+(?:measured |given |shown |recorded |all )?(?:in\s+([^\s,.;:()]+(?: of [a-z]+)?)|\(([^()]{1,16})\))(?=$|[\s,.;:])/.exec(
      s,
    );
  if (!q) return undefined;
  const u = unitWords(`in ${q[2] ?? q[3]!}`);
  if (
    !u ||
    /\b(?:is|are|was|were|be|been|has|had|have|we|i|it|they|he|she|you|took|gave|went|came|fell|rose|grew|made|got|ran|each|the table|this|these|below|above)\b/i.test(
      q[1]!,
    )
  )
    return undefined;
  return `${q[1]!.replace(/^(?:the|all|every)\s+/i, "")}, ${u}`.replace(/^./, (c) => c.toUpperCase());
}
type Add = (head: string[], rows: string[][], i: number, caption?: string, notes?: string[]) => void;
const lost = (row: string) => `${row.slice(0, 40)} is missing: its line has a number too few or too many.`;

/** Where each cell of a line kept apart by spaces starts and ends. */
const places = (l: string) => [...l.matchAll(/\S+(?:\s\S+)*/g)].map((m) => ({ a: m.index, b: m.index + m[0].length, t: m[0] }));
/** A line with a cell left blank, put back under its columns by where each number stands on the page. Null when that isn't plain. */
function under(line: string, full: string[], k: number): string[] | null {
  if (/[|\t]/.test(line)) return null;
  const mine = places(line),
    like = full.map(places).filter((p) => p.length === k);
  if (!like.length || mine.length >= k || mine.length < 2) return null;
  const out = new Array<string>(k).fill("");
  let last = -1;
  for (const c of mine) {
    const far = Array.from({ length: k }, (_, j) => Math.min(...like.map((p) => Math.min(Math.abs(p[j]!.a - c.a), Math.abs(p[j]!.b - c.b))))),
      j = far.indexOf(Math.min(...far));
    if (j <= last || far[j]! > 2) return null;
    out[j] = c.t;
    last = j;
  }
  return out;
}
/** A line of data: a name and then nothing but numbers. */
const isData = (c: string[]) =>
  c.length > 1 &&
  !!c[0] &&
  !isNumberish(c[0]) &&
  /[a-z]/i.test(c[0]) &&
  c.slice(1).every((v) => isNumberish(v) || isLost(v)) &&
  c.slice(1).some(isNumberish);
/** The heading of a table whose first line is already a row: a line just above with one name fewer, over the number columns. */
function shortHead(lines: string[], i: number, k: number, cut: (l: string) => string[], used: Set<number>): { at: number; head: string[] } | null {
  for (let n = i - 1; n >= Math.max(0, i - 3); n--) {
    const l = lines[n]!;
    if (!l.trim() || /^\s*[-|:=\s]+$/.test(l)) continue;
    const c = cut(l).filter(Boolean);
    if (used.has(n) || CAPTION.test(l) || OTHER_CAPTION.test(l) || /^\s*#/.test(l) || c.length !== k - 1) return null;
    if (
      c.some((h) => h.length > 40 || /[a-z]{2}[.!?:]$/.test(h) || (isNumberish(h) && !whenOf(h) && !/[a-z%£]/i.test(h))) ||
      (k === 2 && (!/^\s{3,}/.test(l) || c[0]!.split(" ").length > 4))
    )
      return null;
    // A name that stands over the names is theirs, and the blank is over another column.
    const p = places(l),
      q = places(lines[i]!);
    if (!/[|\t]/.test(l) && p.length === k - 1 && q.length === k && p[0]!.a <= q[0]!.a + 1 && p[0]!.b < q[1]!.a && !whenOf(c[0]!)) {
      const j = Array.from({ length: k - 1 }, (_, m) => m + 1).find((m) => !p.some((h) => h.a < q[m]!.b + 2 && h.b > q[m]!.a - 2));
      return j === undefined ? null : { at: n, head: [...c.slice(0, j), "", ...c.slice(j)] };
    }
    return { at: n, head: ["", ...c] };
  }
  return null;
}

function spaced(lines: string[], used: Set<number>, add: Add) {
  const cut = (l: string) =>
    (l.includes("|") && l.split("|").length > 2
      ? l.replace(/^\s*\||\|\s*$/g, "").split("|")
      : l.includes("\t")
        ? l.split("\t")
        : l.trim().split(/\s{2,}/)
    ).map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const k = cut(lines[i]!).length;
    if (k < 2 || !lines[i]!.trim()) continue;
    const rows: string[][] = [],
      took: number[] = [],
      notes: string[] = [];
    let j = i,
      miss = 0;
    for (; j < lines.length && miss < 4; j++) {
      const l = lines[j]!,
        c = cut(l);
      if (!l.trim() || /^\s*[-|:=\s]+$/.test(l) || /^\s*\d{1,3}\s*$/.test(l)) {
        if (!l.trim() || /^\s*\d{1,3}\s*$/.test(l)) miss++;
        continue;
      }
      if (c.length === k) {
        // The heading again after a page break.
        if (rows.length > 1 && same(c, rows[0]!)) {
          miss = 0;
          continue;
        }
        rows.push(c);
        took.push(j);
        miss = 0;
        continue;
      }
      // A blank cell costs that cell. It doesn't cost the row, or the rows under it.
      const gap =
        rows.length > 0 && k > 2 && c.length < k && c.length > 1 && !isNumberish(c[0]!) && c.slice(1).every((v) => isNumberish(v) || isLost(v))
          ? under(
              l,
              took.map((t) => lines[t]!),
              k,
            )
          : null;
      if (gap && gap[0]) {
        rows.push(gap);
        took.push(j);
        miss = 0;
        continue;
      }
      // One space where the others have two.
      const run = c.length === k - 1 && /^(.*[a-z)])\s+(\S+)$/i.exec(c[0]!);
      if (run && rows.length > 0 && isNumberish(run[2]!) && c.slice(1).every((v) => isNumberish(v))) {
        rows.push([run[1]!, run[2]!, ...c.slice(1)]);
        took.push(j);
        miss = 0;
        continue;
      }
      // A row that wrapped on to a second line: the two halves add up to one row.
      const next = lines[j + 1] ? cut(lines[j + 1]!) : [];
      if (rows.length > 2 && c.length >= 1 && c.length < k && next.length > 1 && c.length + next.length === k + 1) {
        rows.push([...c.slice(0, -1), `${c[c.length - 1]} ${next[0]}`, ...next.slice(1)]);
        took.push(j, j + 1);
        j++;
        miss = 0;
        continue;
      }
      // pandas prints the row name's own heading on a line of its own
      if (rows.length === 1 && c.length === 1 && /^\w{1,20}$/.test(c[0]!)) {
        rows[0]![0] ||= c[0]!;
        continue;
      }
      // A line that can't be placed is left out by name, and the table goes on.
      if (rows.length > 1 && k > 2 && isData(c) && next.length === k && isData(next)) {
        notes.push(lost(c[0]!));
        took.push(j);
        miss = 0;
        continue;
      }
      break;
    }
    // A rule of dashes under the first line says it is the heading, however odd a cell further down is.
    const ruled =
      lines[i]!.includes("|") &&
      /^\s*\|?\s*:?-{2,}[-|:\s]*$/.test(lines[i + 1] ?? "") &&
      !lines[i]!.split("|")
        .slice(1)
        .every((c) => !c.trim() || isNumberish(c));
    if (rows.length < 3 || (k === 2 && rows.filter((r) => isNumberish(r[1]!)).length < (ruled ? (rows.length - 1) / 2 : rows.length - 1))) continue;
    took.forEach((t) => used.add(t));
    const [h, ...rest] = rows as [string[], ...string[][]];
    // The first line is a row like the ones under it, so the heading is the shorter line above, or there is none.
    const data = !ruled && isData(h) && rest.every((r) => isData(r)) && !h.slice(1).every((c) => /^(?:19|20)\d\d$/.test(c)),
      over = data ? shortHead(lines, i, k, cut, used) : null;
    if (over) {
      used.add(over.at);
      add(over.head, rows, over.at, undefined, notes);
    } else if ((!data && h.some((c) => c && !isNumberish(c))) || (!data && rest.length < 3)) add(h, rest, i, undefined, notes);
    else
      add(
        h.map((_, n) => (n ? `Column ${n + 1}` : "")),
        rows,
        i,
        undefined,
        notes,
      );
    i = j - 1;
  }
}
const same = (a: string[], b: string[]) =>
  a.filter((c, i) => c.toLowerCase().replace(/\s*\(.*\)$/, "") === (b[i] ?? "").toLowerCase()).length >= a.length - 1;

function counts(lines: string[], used: Set<number>, add: Add) {
  for (let i = 0; i < lines.length; i++) {
    const rows: string[][] = [];
    let j = i;
    for (; j < lines.length; j++) {
      const m = /^\s*[-*•]?\s*([^:\d][^:]{1,60}):\s*(\d+)\s+(?:out\s+)?of\s+(?:the\s+)?(\d+)\b\s*(.*)$/.exec(lines[j]!);
      if (!m) break;
      rows.push([m[1]!, m[2]!, m[3]!, m[4] ?? ""]);
    }
    if (rows.length > 1 && rows.every((r) => Number(r[1]) <= Number(r[2]))) {
      for (let k = i; k < j; k++) used.add(k);
      add(
        ["Group", "Count", "Out of"],
        rows.map((r) => r.slice(0, 3)),
        i,
        squash(rows[0]![3]!) || undefined,
      );
      i = j;
    }
  }
}

function stacked(lines: string[], used: Set<number>, add: Add) {
  const short = (l: string | undefined, k: number) =>
    l !== undefined &&
    !used.has(k) &&
    l.trim().length > 0 &&
    l.trim().length <= 45 &&
    !/[a-z]{2}[.!?]$/.test(l.trim()) &&
    !CAPTION.test(l) &&
    !OTHER_CAPTION.test(l) &&
    !/^#/.test(l.trim());
  let i = 0;
  while (i < lines.length) {
    if (!short(lines[i], i)) {
      i++;
      continue;
    }
    let j = i;
    while (j < lines.length && short(lines[j], j)) j++;
    const cells = lines.slice(i, j).map((l) => l.trim());
    const best = cells.length >= 6 ? fold(cells) : null;
    if (best) {
      for (let k = i; k < j; k++) used.add(k);
      add(best.head, best.rows, i);
    }
    i = j;
  }
  apart(lines, used, short, add);
}
/**
 * A table out of a Word file, or pasted from one: every cell is a paragraph, so a blank line stands after each, and an empty
 * cell is a blank line more. A heading before the table or after it looks like a cell too, so up to two at either end may go.
 */
function apart(lines: string[], used: Set<number>, short: (l: string | undefined, k: number) => boolean, add: Add) {
  for (let i = 0; i < lines.length; i++) {
    if (!short(lines[i], i) || (lines[i + 1] ?? "x").trim()) continue;
    const cells = [lines[i]!.trim()],
      at = [i];
    let k = i;
    for (;;) {
      if ((lines[k + 1] ?? "x").trim()) break;
      const l = lines[k + 2];
      if (short(l, k + 2)) {
        cells.push(l!.trim());
        at.push(k + 2);
        k += 2;
      } else if (l !== undefined && !l.trim() && !(lines[k + 3] ?? "x").trim() && short(lines[k + 4], k + 4)) {
        cells.push("", lines[k + 4]!.trim());
        at.push(k + 2, k + 4);
        k += 4;
      } else break;
    }
    let best: { head: string[]; rows: string[][]; score: number } | null = null,
      from = 0,
      to = 0;
    if (cells.length >= 6)
      for (let a = 0; a <= 2; a++)
        for (let b = 0; b <= 2; b++) {
          const out = [...cells.slice(0, a), ...(b ? cells.slice(-b) : [])];
          if (out.some((c) => !c || isNumberish(c)) || cells.length - a - b < 6) continue;
          const f = fold(cells.slice(a, cells.length - b), true);
          if (f && f.score - 0.1 * (a + b) > (best?.score ?? 1.2)) {
            best = { ...f, score: f.score - 0.1 * (a + b) };
            from = a;
            to = cells.length - b;
          }
        }
    // "Contents" over "Page" is where things are.
    if (best && !/^(?:page|pg|p)\b/i.test(best.head.at(-1)!)) {
      for (let q = at[from]!; q <= at[to - 1]!; q++) used.add(q);
      add(best.head, best.rows, at[from]!);
    }
    i = k;
  }
}
/** The one way to fold a run of cells into even rows: every number column all numbers, the first column names or steps. */
function fold(cells: string[], whole1 = false): { head: string[]; rows: string[][]; score: number } | null {
  let best: { head: string[]; rows: string[][]; score: number } | null = null;
  // Paragraphs with nothing over them are a list of contents or a title page as often as a table, so those need their headings.
  for (let k = 2; k <= 8; k++)
    for (const off of whole1 ? [k, k - 1] : [k, k - 1, 0]) {
      const head =
        off === k ? cells.slice(0, k) : off ? ["", ...cells.slice(0, k - 1)] : Array.from({ length: k }, (_, i) => (i ? `Column ${i + 1}` : ""));
      if (off && head.some((c) => c && isNumberish(c) && !/[a-z]{3}/i.test(c))) continue;
      const rest = cells.slice(off),
        whole = Math.floor(rest.length / k),
        over = rest.length % k;
      if (whole < 2 || (over && (whole1 || !(over >= 2 && whole >= 2)))) continue;
      const rows = Array.from({ length: whole }, (_, r) => rest.slice(r * k, r * k + k));
      if (over && !isNumberish(rest[whole * k]!)) rows.push([...rest.slice(whole * k), ...new Array<string>(k - over).fill("")]);
      else if (over) continue;
      const full = rows.slice(0, whole);
      // Evenly spaced numbers read across are the marks on a graph's axis, not a table.
      const run = full
        .flat()
        .filter((v) => isNumberish(v))
        .map((v) => Number(v.replace(/[^\d.−-]/g, "").replace("−", "-")));
      if (run.length > 3 && run.every((v, i) => i < 2 || Math.abs(v - 2 * run[i - 1]! + run[i - 2]!) < 1e-6)) continue;
      const kinds = Array.from({ length: k }, (_, c) => {
        const col = full.map((r) => r[c]!);
        const n = col.filter((v) => isNumberish(v)).length,
          e = col.filter(isLost).length;
        return n + e === col.length && n > (e ? 1 : 0) ? "number" : n === 0 ? "text" : "mixed";
      });
      // "None", "1 or 2", "3 to 5", "6": steps with names, when all that stands beside them is numbers under a heading.
      const steps = kinds[0] === "mixed" && off === k && kinds.slice(1).every((x) => x === "number");
      if (steps) kinds[0] = "text";
      if (kinds.includes("mixed") || !kinds.slice(1).includes("number")) continue;
      const score =
        kinds.filter((x) => x === "number").length / k +
        (steps ? 0.2 : kinds[0] === "text" ? 0.6 : 0) +
        (off === k ? 0.5 : off ? 0.35 : 0) +
        (new Set(full.map((r) => r[0])).size === full.length ? 0.4 : 0) -
        (over ? 0.3 : 0);
      if (!best || score > best.score) best = { head, rows, score };
    }
  return best && best.score > 1.2 ? best : null;
}

/** A cell by itself, and one with what belongs to it after it: "14 (82.4)", "3.2 \u00b1 0.4", "1.23 [0.98, 1.55]". */
const LONE = "(?:[-+\u2212]?[\u00a3$\u20ac]?\\d[\\d.,]*%?|\\([\u00a3$\u20ac]?\\d[\\d.,]*[mk]?\\))",
  MORE = "[-+\u2212]?\\d[\\d.,]*%?";
const WITH = `[<>~\u2248\u2264\u2265]?[-+\u2212]?[\u00a3$\u20ac]?(?:\\d{1,3}(?::\\d\\d){1,2}|\\d[\\d.,]*)%?[*\u2020\u2021]{0,3}(?:\\s?(?:\u00b1|\\+\\/-)\\s?${MORE})?(?:\\s?[(\\[](?:(?:n|SD|SE)\\s?=?\\s?)?${MORE}(?:\\s?(?:[-\u2013,;]|to)\\s?${MORE})?[)\\]])?`;
const lineOf = (cell: string, least: number) => new RegExp(`^(\\S(?:.*?\\S)??)((?:\\s+${cell}){${least},8})$`);
const WAYS = [
  { row: lineOf(LONE, 2), cell: new RegExp(LONE, "g") },
  { row: lineOf(WITH, 1), cell: new RegExp(WITH, "g") },
];
/** The lines from here down that hold a name and the same count of cells. */
function runOf(lines: string[], used: Set<number>, i: number, way: (typeof WAYS)[number]) {
  const rows: string[][] = [],
    at: number[] = [],
    notes: string[] = [];
  let j = i,
    k = 0;
  const read = (l?: string) => {
    const m = l !== undefined && l.length <= 120 ? way.row.exec(l.trim()) : null;
    return m ? { m, v: m[2]!.match(way.cell)! } : null;
  };
  for (; j < lines.length && !used.has(j); j++) {
    const got = read(lines[j]);
    if (!got) break;
    const { m, v } = got;
    // One line with a number too few is left out by name. The rows under it still count.
    if (k && v.length !== k) {
      if (rows.length > 1 && read(lines[j + 1])?.v.length === k) {
        notes.push(lost(m[1]!));
        continue;
      }
      break;
    }
    k = v.length;
    rows.push([m[1]!, ...v]);
    at.push(j);
  }
  // "Week 1", "Week 2": the number is part of the name.
  if (k > 1 && rows.length > 2 && rows.every((r) => r[0] === rows[0]![0]) && new Set(rows.map((r) => r[1])).size === rows.length) {
    rows.forEach((r) => r.splice(0, 2, `${r[0]} ${r[1]}`));
    k--;
  }
  const more = counted(lines, used, i, way);
  return more && more.rows.length > rows.length ? more : { rows, at, notes, j, k };
}
/** "Gym 1", "Gym 2", "Music streaming": where some lines hold one number more than the rest, and it counts the things that share a name, it is part of the name. */
function counted(lines: string[], used: Set<number>, i: number, way: (typeof WAYS)[number]) {
  const got: { name: string; v: string[]; at: number }[] = [],
    notes: string[] = [];
  let j = i,
    lo = Infinity,
    hi = 0;
  for (; j < lines.length && !used.has(j); j++) {
    const l = lines[j]!,
      m = l.length <= 120 ? way.row.exec(l.trim()) : null;
    if (!m) break;
    const v = m[2]!.match(way.cell)!;
    if (Math.max(hi, v.length) - Math.min(lo, v.length) > 1) break;
    lo = Math.min(lo, v.length);
    hi = Math.max(hi, v.length);
    got.push({ name: m[1]!, v, at: j });
  }
  if (hi !== lo + 1) return null;
  const long = got.filter((r) => r.v.length === hi),
    sets = new Map<string, number[]>();
  for (const r of long) {
    if (!/^[1-9]\d?$/.test(r.v[0]!)) return null;
    const key = r.name.toLowerCase(),
      l = sets.get(key) ?? [];
    if (l.includes(Number(r.v[0]))) return null;
    sets.set(key, [...l, Number(r.v[0])]);
  }
  const run = [...sets.values()].filter((l) => l.length > 1);
  if (
    !run.length ||
    !run.every((l) => {
      const s = [...l].sort((a, b) => a - b);
      return s.at(-1)! - s[0]! === s.length - 1;
    })
  )
    return null;
  // A shorter line that shares a counted name has lost a number of its own.
  const whole = got.filter((r) => {
    const torn = r.v.length === lo && sets.has(r.name.toLowerCase());
    if (torn) notes.push(lost(`${r.name} ${r.v[0]}`));
    return !torn;
  });
  return {
    rows: whole.map((r) => (r.v.length === hi ? [`${r.name} ${r.v[0]}`, ...r.v.slice(1)] : [r.name, ...r.v])),
    at: whole.map((r) => r.at),
    notes,
    j,
    k: lo,
  };
}
/** The names of the columns where they are spread over the lines between a caption and the first row: "Words Whole contract", "Cancellation", "clause". */
function spread(lines: string[], used: Set<number>, i: number, k: number): { head: string[]; from: number } | null {
  let at = i - 1;
  while (at >= 0 && i - at <= 5 && !used.has(at) && !CAPTION.test(lines[at]!)) at--;
  if (at < 0 || i - at > 5 || i - at < 3 || used.has(at)) return null;
  const over = lines.slice(at + 1, i).map((l) => l.trim());
  if (over.some((l) => !l || l.length > 60 || /[.:;,!?]$/.test(l) || /^#/.test(l))) return null;
  const parts = over.join(" ").split(/\s+(?=[A-Z\u00c0-\u00de])/);
  return parts.length === k + 1 ? { head: parts, from: at + 1 } : parts.length === k ? { head: ["", ...parts], from: at + 1 } : null;
}

function named(lines: string[], used: Set<number>, add: Add) {
  for (let i = 0; i < lines.length; i++) {
    // A share in brackets after a count is the count's own, where every row has it so. A loss stands in brackets in some rows and not in others.
    const [lone, both] = WAYS.map((w) => runOf(lines, used, i, w)) as [ReturnType<typeof runOf>, ReturnType<typeof runOf>],
      held = both.rows.filter((r) => r.slice(1).some((c) => /[(\[\u00b1]/.test(c))).length,
      { rows, at, notes, j, k } =
        (held > both.rows.length / 2 && both.rows.length >= lone.rows.length) || (both.k > 1 && both.rows.length > lone.rows.length) ? both : lone;
    // A sentence that ends in two numbers now and then isn't a table; three in a row with the same shape is.
    if (rows.length < 3) continue;
    const wordy = rows.findLastIndex((r) => r[0]!.split(" ").length > 6);
    if (wordy >= 0) {
      i = at[wordy]!;
      continue;
    }
    // Numbers in brackets all the way down a column are spreads, and stand beside a number. They are no column of losses.
    if (Array.from({ length: k }, (_, c) => rows.every((r) => inBrackets(r[c + 1]!))).some(Boolean)) {
      i = j - 1;
      continue;
    }
    // "Stretch Pebbles Mean long axis (mm)": where one word each doesn't give every column its name, each capital starts one.
    const over = lines[i - 1] ?? "",
      words = over.trim().split(/\s+/),
      caps = over.trim().split(/\s+(?=[A-Z])/),
      cut = over.includes("/") ? over.split(/\s*\/\s*/) : words;
    const parts =
      [cut, words].find((q) => q.length === k + 1) ?? (caps.length === k + 1 && over.length <= 90 && !/[.:;,!?]\s*$/.test(over) ? caps : cut);
    const brief =
        parts.length === k &&
        !CAPTION.test(over) &&
        !OTHER_CAPTION.test(over) &&
        !/[.!?:,]$/.test(over.trim()) &&
        !/^#/.test(over.trim()) &&
        parts.every((p) => whenOf(p)),
      named = parts.length === k + 1 || brief;
    const wide = named ? null : spread(lines, used, i, k),
      head = brief ? ["", ...parts] : named ? parts : (wide?.head ?? ["", ...Array.from({ length: k }, (_, c) => `Column ${c + 2}`)]);
    for (let n = wide?.from ?? i - (named ? 1 : 0); n < j; n++) used.add(n);
    add(head, rows, (wide?.from ?? i) - 1, undefined, notes);
    i = j;
  }
}

function units(lines: string[], used: Set<number>, add: Add) {
  const part = /^[-+−]?[£$€]?\d[\d,]*(?:\.\d+)?\s*([A-Za-z%°µ][\wµ/²³%°]*)?$/;
  for (let i = 0; i < lines.length; i++) {
    const rows: string[][] = [];
    let j = i,
      shape = "";
    for (; j < lines.length && !used.has(j); j++) {
      const m = /^\s*[-*•]?\s*([^:]{1,40}):\s*(.+?)[.;]?\s*$/.exec(lines[j]!),
        v = m?.[2]!.split(/[,;]\s+/);
      if (!v || v.length < 2 || v.length > 6 || !v.every((c) => part.test(c))) break;
      const u = v.map((c) => part.exec(c)![1] ?? "").join("|");
      if (rows.length && u !== shape) break;
      shape = u;
      rows.push([m![1]!, ...v.map((c) => c.replace(/\s*[A-Za-zµ°][\wµ/²³]*$/, ""))]);
    }
    if (rows.length < 3) continue;
    for (let k = i; k < j; k++) used.add(k);
    const first = rows.map((r) => r[0]!.split(" ")[0]!),
      who = first.every((w) => w === first[0]) && /^[A-Za-z]{3,}$/.test(first[0]!) ? first[0]! : "Name";
    add(
      [who, ...shape.split("|").map((u, c) => (u.length > 3 ? `${u.charAt(0).toUpperCase()}${u.slice(1)}` : u ? `Value (${u})` : `Column ${c + 2}`))],
      rows,
      i,
    );
    i = j;
  }
}
function bare(lines: string[], used: Set<number>, add: Add) {
  const num = /^[-+−]?\d[\d,]*(?:\.\d+)?%?$/;
  for (let i = 0; i < lines.length; i++) {
    const rows: string[][] = [];
    let j = i;
    for (; j < lines.length && !used.has(j); j++) {
      const v = lines[j]!.trim().split(/\s+/);
      if (v.length < 2 || v.length > 8 || !v.every((c) => num.test(c)) || (rows.length && v.length !== rows[0]!.length)) break;
      rows.push(v);
    }
    if (rows.length < 4) continue;
    // The heading must fold into the same count of names, each ending at its unit. Without one the numbers can't be told apart.
    const over = lines[i - 1] ?? "",
      head = over.match(/[^()]+\([^)]+\)/g)?.map((h) => h.trim()) ?? over.trim().split(/\s+/);
    if (head.length !== rows[0]!.length || head.some((h) => num.test(h))) continue;
    for (let k = i - 1; k < j; k++) used.add(k);
    add(head, rows, i - 1);
    i = j;
  }
}

const NUMBER = /^[-+\u2212\u2013~<>\u2248]?[\u00a3$\u20ac]?\d[\d,]*(?:\.\d+)?%?$/;
/**
 * G: text pasted out of a PDF, or a page that kept no line breaks: the headings and every row run on in one line. The headings can be told apart only
 * where each ends at a unit in brackets, and the rows only where they all hold the same count of numbers, so nothing else is read this way. A row may open
 * with a name ("Oak 12 3.4"), or with a word and its number ("Beam 2 12 3.4"). What stands after the last row goes back to the prose.
 */
function together(lines: string[], used: Set<number>, add: Add, rest: (i: number, text: string) => void) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (used.has(i) || line.length < 40 || line.length > 20_000 || !/\([^()]{1,16}\)\s+\S/.test(line)) continue;
    // The headings end at the last bracket with nothing but a row after it.
    const heads = [...line.matchAll(/([^()]+?)\s*\(([^()]{1,16})\)(?=\s)/g)];
    let n = 0,
      end = 0;
    for (const h of heads) {
      if (h.index !== end || /[.!?;]\s/.test(h[1]!) || (n && NUMBER.test(h[1]!.trim().split(/\s+/)[0]!))) break;
      n++;
      end = h.index + h[0].length;
    }
    if (n < 2 || n > 12) continue;
    const words = line.slice(end).trim().split(/\s+/),
      is = (t?: string) => t !== undefined && (NUMBER.test(t) || isGap(t));
    const names = heads.slice(0, n).map((h) => squash(`${h[1]!} (${h[2]!})`)),
      caption = CAPTION.test(names[0]!) ? names[0]!.replace(/\s*\([^()]*\)$/, "") : undefined;
    // Its caption ran into the first heading: the heading is what follows the last capital letter.
    if (caption !== undefined) {
      const k = names[0]!.search(/\b[A-Z][^A-Z]*$/);
      if (k < 1) continue;
      names[0] = names[0]!.slice(k);
    }
    const rows: string[][] = [];
    let at = 0,
      named: boolean | null = null,
      lead = 0;
    while (at < words.length) {
      let k = at;
      while (k < words.length && !is(words[k])) k++;
      const name = words.slice(at, k),
        own = name.length > 0;
      if (named === null) named = own;
      if (own !== named || name.length > 6 || name.some((w) => /[.!?]$/.test(w) && w.length > 3)) break;
      let m = k;
      while (m < words.length && is(words[m]) && (own || m - k < n)) m++;
      const got = m - k;
      if (own && !rows.length) lead = got === n + 1 && /^\d+$/.test(words[k]!) ? 1 : 0;
      if (got !== n + (own ? lead : 0)) break;
      rows.push([...(own ? [[...name, ...words.slice(k, k + lead)].join(" ")] : []), ...words.slice(k + (own ? lead : 0), m)]);
      at = m;
    }
    const left = words.slice(at).join(" ");
    if (
      rows.length < 3 ||
      rows.length * n < (named ? 6 : 8) ||
      is(words[at]) ||
      (named && new Set(rows.map((r) => r[0]!.toLowerCase())).size < rows.length) ||
      (/^\D{0,40}\d/.test(left) && !/^[A-Z][a-z]/.test(left))
    )
      continue;
    used.add(i);
    if (left) {
      used.delete(i);
      rest(i, left);
    }
    add(
      named ? ["", ...names] : names,
      rows,
      i,
      caption && squash(caption.slice(0, caption.length - names[0]!.replace(/\s*\([^()]*\)$/, "").length)),
    );
  }
}
